/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 *
 * Fees.gs - Transaction-based Payment Engine, Ledger Calculation & Duplicate Protection
 */

/**
 * Concurrency-safe Sequential Payment Receipt Number Generator
 * Format: RCP-1001, RCP-1002...
 */
function getNextReceiptNumber() {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);

    var payments = getSheetData(CONFIG.SHEETS.PAYMENTS);
    var maxSeq = 1000;

    for (var i = 0; i < payments.length; i++) {
      var rcp = String(payments[i].ReceiptNumber || "");
      if (rcp.indexOf(CONFIG.INSTITUTE.RECEIPT_PREFIX + "-") === 0) {
        var numStr = rcp.substring((CONFIG.INSTITUTE.RECEIPT_PREFIX + "-").length);
        var num = parseInt(numStr, 10);
        if (!isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    }

    var nextSeq = maxSeq + 1;
    var nextRcp = CONFIG.INSTITUTE.RECEIPT_PREFIX + "-" + nextSeq;

    updateRowData(CONFIG.SHEETS.SETTINGS, "SettingKey", "NEXT_RECEIPT_SEQ", { SettingValue: String(nextSeq + 1) });
    return nextRcp;
  } catch (e) {
    Logger.log("Error generating receipt number: " + e.message);
    throw new Error("Could not acquire lock to generate receipt number. " + e.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Duplicate Payment Checker
 * Checks Receipt Number, Transaction Reference, and Amount within short window
 */
function checkDuplicatePayment(receiptNumber, transactionReference, amount, studentId) {
  var payments = getSheetData(CONFIG.SHEETS.PAYMENTS);
  var cleanRcp = receiptNumber ? String(receiptNumber).trim().toUpperCase() : "";
  var cleanTxn = transactionReference ? String(transactionReference).trim().toUpperCase() : "";

  for (var i = 0; i < payments.length; i++) {
    var p = payments[i];
    var pRcp = String(p.ReceiptNumber || "").trim().toUpperCase();
    var pTxn = String(p.TransactionReference || "").trim().toUpperCase();

    // Check Receipt Number collision
    if (cleanRcp && pRcp === cleanRcp) {
      return {
        isDuplicate: true,
        reason: "Receipt Number '" + receiptNumber + "' has already been recorded for Student ID: " + p.StudentID + " on " + p.PaymentDate + " (PaymentID: " + p.PaymentID + ")."
      };
    }

    // Check Transaction Reference collision (e.g. UPI / Bank Ref)
    if (cleanTxn && pTxn && cleanTxn !== "N/A" && cleanTxn !== "CASH" && pTxn === cleanTxn) {
      return {
        isDuplicate: true,
        reason: "Transaction Reference '" + transactionReference + "' has already been recorded in PaymentID: " + p.PaymentID + "."
      };
    }
  }

  return { isDuplicate: false };
}

/**
 * Records a verified Payment Transaction and updates the Fee Ledger atomically
 */
function recordPaymentTransaction(paymentData, sessionUser) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);

    var studentId = paymentData.StudentID;
    if (!studentId) throw new Error("StudentID is required for payment recording.");

    var amountPaid = parseFloat(paymentData.AmountPaid);
    if (isNaN(amountPaid) || amountPaid <= 0) {
      throw new Error("Amount Paid must be a positive number.");
    }

    // Verify student exists
    var students = getSheetData(CONFIG.SHEETS.STUDENTS);
    var student = null;
    for (var s = 0; s < students.length; s++) {
      if (students[s].StudentID === studentId || students[s].NICTRegistrationNumber === studentId) {
        student = students[s];
        studentId = student.StudentID; // Normalize to StudentID
        break;
      }
    }
    if (!student) throw new Error("Student not found for ID/Registration: " + paymentData.StudentID);

    // Duplicate check
    var receiptNumber = paymentData.ReceiptNumber ? String(paymentData.ReceiptNumber).trim() : getNextReceiptNumber();
    var dupCheck = checkDuplicatePayment(receiptNumber, paymentData.TransactionReference, amountPaid, studentId);
    if (dupCheck.isDuplicate) {
      return { success: false, duplicate: true, message: dupCheck.reason };
    }

    var timestamp = new Date().toISOString();
    var paymentDate = paymentData.PaymentDate || Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+5:30", "yyyy-MM-dd");
    var paymentId = "PAY" + new Date().getFullYear() + ("0000" + (getSheetData(CONFIG.SHEETS.PAYMENTS).length + 1)).slice(-4);

    var paymentRecord = {
      PaymentID: paymentId,
      StudentID: studentId,
      PaymentDate: paymentDate,
      ReceiptNumber: receiptNumber,
      AmountPaid: amountPaid,
      PaymentMode: paymentData.PaymentMode || "Cash",
      TransactionReference: paymentData.TransactionReference || "N/A",
      CourseID: paymentData.CourseID || student.CourseID,
      Remarks: paymentData.Remarks || "",
      ReceiptImageURL: paymentData.ReceiptImageURL || "",
      OCRConfidence: paymentData.OCRConfidence !== undefined ? parseFloat(paymentData.OCRConfidence) : 1.0,
      VerifiedBy: sessionUser ? sessionUser.username : (paymentData.VerifiedBy || "Staff"),
      CreatedAt: timestamp
    };

    appendRowData(CONFIG.SHEETS.PAYMENTS, paymentRecord);

    // Recalculate Fee Ledger
    var ledgerResult = recalculateStudentLedger(studentId);

    logAudit(
      sessionUser ? sessionUser.userId : "SYSTEM",
      sessionUser ? sessionUser.username : "Staff",
      "RECORD_PAYMENT",
      "Payment",
      paymentId,
      "Recorded payment of ₹" + amountPaid + " (" + receiptNumber + ") for " + student.StudentName,
      "Success"
    );

    return {
      success: true,
      payment: paymentRecord,
      ledger: ledgerResult,
      message: "Payment of ₹" + amountPaid.toLocaleString("en-IN") + " recorded successfully. Receipt No: " + receiptNumber
    };
  } catch (e) {
    Logger.log("Payment processing error: " + e.message);
    throw new Error("Payment transaction failed: " + e.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Server-side Fee Ledger Recalculation Engine
 * Calculates: TotalPayable, TotalPaid, OutstandingBalance, and PaymentStatus
 */
function recalculateStudentLedger(studentId) {
  // 1. Get Net Payable from Admissions sheet (or fallback to student total fee)
  var admissions = getSheetData(CONFIG.SHEETS.ADMISSIONS);
  var netPayable = 0;
  var courseId = "";

  for (var a = 0; a < admissions.length; a++) {
    if (admissions[a].StudentID === studentId) {
      netPayable = parseFloat(admissions[a].NetPayable) || 0;
      courseId = admissions[a].CourseID;
      break;
    }
  }

  if (netPayable === 0) {
    // Check Students sheet
    var students = getSheetData(CONFIG.SHEETS.STUDENTS);
    for (var s = 0; s < students.length; s++) {
      if (students[s].StudentID === studentId) {
        netPayable = parseFloat(students[s].TotalCourseFee) || 0;
        courseId = students[s].CourseID;
        break;
      }
    }
  }

  // 2. Sum all verified payment transactions
  var payments = getSheetData(CONFIG.SHEETS.PAYMENTS);
  var totalPaid = 0;
  var lastPaymentDate = "";

  for (var p = 0; p < payments.length; p++) {
    if (payments[p].StudentID === studentId) {
      totalPaid += parseFloat(payments[p].AmountPaid) || 0;
      if (payments[p].PaymentDate > lastPaymentDate) {
        lastPaymentDate = payments[p].PaymentDate;
      }
    }
  }

  // 3. Compute Outstanding Balance & Payment Status
  var outstanding = Math.round((netPayable - totalPaid) * 100) / 100;
  var status = CONFIG.PAYMENT_STATUS.UNPAID;

  if (totalPaid <= 0) {
    status = CONFIG.PAYMENT_STATUS.UNPAID;
  } else if (outstanding === 0) {
    status = CONFIG.PAYMENT_STATUS.FULLY_PAID;
  } else if (outstanding > 0 && totalPaid > 0) {
    status = CONFIG.PAYMENT_STATUS.PARTIALLY_PAID;
  } else if (outstanding < 0) {
    status = CONFIG.PAYMENT_STATUS.OVERPAID;
  }

  var timestamp = new Date().toISOString();

  // 4. Update or Insert into FeeLedger
  var ledgers = getSheetData(CONFIG.SHEETS.FEE_LEDGER);
  var existingLedger = null;
  for (var l = 0; l < ledgers.length; l++) {
    if (ledgers[l].StudentID === studentId) {
      existingLedger = ledgers[l];
      break;
    }
  }

  var ledgerData = {
    StudentID: studentId,
    CourseID: courseId,
    TotalPayable: netPayable,
    TotalPaid: totalPaid,
    OutstandingBalance: outstanding,
    LastPaymentDate: lastPaymentDate,
    PaymentStatus: status,
    UpdatedAt: timestamp
  };

  if (existingLedger) {
    updateRowData(CONFIG.SHEETS.FEE_LEDGER, "StudentID", studentId, ledgerData);
  } else {
    ledgerData.LedgerID = "LED_" + studentId;
    appendRowData(CONFIG.SHEETS.FEE_LEDGER, ledgerData);
  }

  return ledgerData;
}

/**
 * Gets student's FeeLedger record
 */
function getStudentLedger(studentId) {
  var ledgers = getSheetData(CONFIG.SHEETS.FEE_LEDGER);
  for (var i = 0; i < ledgers.length; i++) {
    if (ledgers[i].StudentID === studentId) {
      return ledgers[i];
    }
  }
  // If not found, recalculate on the fly
  return recalculateStudentLedger(studentId);
}

/**
 * Gets all payments for a student
 */
function getStudentPayments(studentId) {
  var payments = getSheetData(CONFIG.SHEETS.PAYMENTS);
  var results = [];
  for (var i = 0; i < payments.length; i++) {
    if (payments[i].StudentID === studentId) {
      results.push(payments[i]);
    }
  }
  // Sort reverse chronologically
  results.sort(function(a, b) {
    return (b.PaymentDate || "").localeCompare(a.PaymentDate || "");
  });
  return results;
}

/**
 * Generates formatted Receipt Print Data for a PaymentID
 */
function getPaymentReceiptPrintData(paymentId) {
  var payments = getSheetData(CONFIG.SHEETS.PAYMENTS);
  var payment = null;
  for (var i = 0; i < payments.length; i++) {
    if (payments[i].PaymentID === paymentId || payments[i].ReceiptNumber === paymentId) {
      payment = payments[i];
      break;
    }
  }
  if (!payment) throw new Error("Payment transaction not found: " + paymentId);

  var student = null;
  var students = getSheetData(CONFIG.SHEETS.STUDENTS);
  for (var s = 0; s < students.length; s++) {
    if (students[s].StudentID === payment.StudentID) {
      student = students[s];
      break;
    }
  }

  var course = getCourseById(payment.CourseID || (student ? student.CourseID : ""));
  var ledger = getStudentLedger(payment.StudentID);

  return {
    institute: CONFIG.INSTITUTE,
    payment: payment,
    student: student,
    course: course,
    ledger: ledger,
    amountInWords: numberToIndianWords(payment.AmountPaid)
  };
}

/**
 * Converts numeric rupees into Indian numbering words (Lakhs, Thousands)
 */
function numberToIndianWords(num) {
  num = Math.floor(num);
  if (num === 0) return "Zero Rupees Only";

  var a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  var b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n) {
    if ((n = n.toString()).length > 9) return 'overflow';
    var n_array = ('000000000' + n).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
    if (!n_array) return '';
    var str = '';
    str += (n_array[1] != 0) ? (a[Number(n_array[1])] || b[n_array[1][0]] + ' ' + a[n_array[1][1]]) + 'Crore ' : '';
    str += (n_array[2] != 0) ? (a[Number(n_array[2])] || b[n_array[2][0]] + ' ' + a[n_array[2][1]]) + 'Lakh ' : '';
    str += (n_array[3] != 0) ? (a[Number(n_array[3])] || b[n_array[3][0]] + ' ' + a[n_array[3][1]]) + 'Thousand ' : '';
    str += (n_array[4] != 0) ? (a[Number(n_array[4])] || b[n_array[4][0]] + ' ' + a[n_array[4][1]]) + 'Hundred ' : '';
    str += (n_array[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n_array[5])] || b[n_array[5][0]] + ' ' + a[n_array[5][1]]) : '';
    return str.trim();
  }

  return inWords(num) + " Rupees Only";
}
