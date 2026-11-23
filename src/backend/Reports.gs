/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 *
 * Reports.gs - Analytics, Financial Summaries, Ledger Statements & CSV Exporter
 */

/**
 * Generates comprehensive Dashboard Metrics & Chart Datasets
 */
function getDashboardMetrics() {
  var students = getSheetData(CONFIG.SHEETS.STUDENTS);
  var payments = getSheetData(CONFIG.SHEETS.PAYMENTS);
  var ledgers = getSheetData(CONFIG.SHEETS.FEE_LEDGER);
  var courses = getSheetData(CONFIG.SHEETS.COURSES);

  var totalStudents = students.length;
  var activeStudents = 0;
  for (var i = 0; i < students.length; i++) {
    if (students[i].StudentStatus === "Active") activeStudents++;
  }

  var todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+5:30", "yyyy-MM-dd");
  var currentMonthStr = todayStr.substring(0, 7); // yyyy-MM

  var todayCollection = 0;
  var monthlyCollection = 0;
  var totalCollection = 0;

  for (var p = 0; p < payments.length; p++) {
    var pAmt = parseFloat(payments[p].AmountPaid) || 0;
    totalCollection += pAmt;
    var pDate = String(payments[p].PaymentDate || "");
    if (pDate === todayStr) {
      todayCollection += pAmt;
    }
    if (pDate.indexOf(currentMonthStr) === 0) {
      monthlyCollection += pAmt;
    }
  }

  var totalPayable = 0;
  var totalOutstanding = 0;
  var fullyPaidCount = 0;
  var partiallyPaidCount = 0;
  var unpaidCount = 0;

  for (var l = 0; l < ledgers.length; l++) {
    totalPayable += parseFloat(ledgers[l].TotalPayable) || 0;
    var out = parseFloat(ledgers[l].OutstandingBalance) || 0;
    totalOutstanding += out;

    var status = ledgers[l].PaymentStatus;
    if (status === CONFIG.PAYMENT_STATUS.FULLY_PAID) fullyPaidCount++;
    else if (status === CONFIG.PAYMENT_STATUS.PARTIALLY_PAID) partiallyPaidCount++;
    else unpaidCount++;
  }

  // Course-wise Breakdown
  var courseMap = {};
  for (var c = 0; c < courses.length; c++) {
    courseMap[courses[c].CourseID] = {
      name: courses[c].CourseName,
      code: courses[c].CourseCode,
      studentCount: 0,
      totalFees: 0,
      collectedFees: 0,
      outstandingFees: 0
    };
  }

  for (var s = 0; s < students.length; s++) {
    var cid = students[s].CourseID;
    if (courseMap[cid]) {
      courseMap[cid].studentCount++;
      courseMap[cid].totalFees += parseFloat(students[s].TotalCourseFee) || 0;
    }
  }

  for (var l2 = 0; l2 < ledgers.length; l2++) {
    var lCid = ledgers[l2].CourseID;
    if (courseMap[lCid]) {
      courseMap[lCid].collectedFees += parseFloat(ledgers[l2].TotalPaid) || 0;
      courseMap[lCid].outstandingFees += parseFloat(ledgers[l2].OutstandingBalance) || 0;
    }
  }

  // Monthly collection breakdown for last 6 months
  var monthlyTrend = getMonthlyCollectionTrend(payments, 6);

  // Recent 5 admissions
  var recentAdmissions = students.slice(-5).reverse();

  // Recent 5 payments
  var recentPayments = payments.slice(-5).reverse();

  // Top outstanding dues list (max 10)
  var duesList = [];
  for (var d = 0; d < ledgers.length; d++) {
    var bal = parseFloat(ledgers[d].OutstandingBalance) || 0;
    if (bal > 0) {
      var stu = null;
      for (var st = 0; st < students.length; st++) {
        if (students[st].StudentID === ledgers[d].StudentID) {
          stu = students[st];
          break;
        }
      }
      if (stu) {
        duesList.push({
          studentId: stu.StudentID,
          studentName: stu.StudentName,
          regNo: stu.NICTRegistrationNumber,
          mobile: stu.Mobile,
          course: courseMap[stu.CourseID] ? courseMap[stu.CourseID].name : stu.CourseID,
          totalPayable: parseFloat(ledgers[d].TotalPayable) || 0,
          totalPaid: parseFloat(ledgers[d].TotalPaid) || 0,
          outstandingBalance: bal,
          status: ledgers[d].PaymentStatus
        });
      }
    }
  }
  duesList.sort(function(a, b) { return b.outstandingBalance - a.outstandingBalance; });
  duesList = duesList.slice(0, 10);

  return {
    kpis: {
      totalStudents: totalStudents,
      activeStudents: activeStudents,
      todayCollection: todayCollection,
      monthlyCollection: monthlyCollection,
      totalCollection: totalCollection,
      totalPayable: totalPayable,
      totalOutstanding: totalOutstanding,
      fullyPaidCount: fullyPaidCount,
      partiallyPaidCount: partiallyPaidCount,
      unpaidCount: unpaidCount
    },
    courseBreakdown: courseMap,
    monthlyTrend: monthlyTrend,
    recentAdmissions: recentAdmissions,
    recentPayments: recentPayments,
    outstandingDues: duesList
  };
}

/**
 * Calculates monthly collection trend for the last N months
 */
function getMonthlyCollectionTrend(payments, numMonths) {
  var months = [];
  var d = new Date();
  for (var i = numMonths - 1; i >= 0; i--) {
    var past = new Date(d.getFullYear(), d.getMonth() - i, 1);
    var key = Utilities.formatDate(past, Session.getScriptTimeZone() || "GMT+5:30", "yyyy-MM");
    var label = Utilities.formatDate(past, Session.getScriptTimeZone() || "GMT+5:30", "MMM yyyy");
    months.push({ key: key, label: label, total: 0 });
  }

  for (var p = 0; p < payments.length; p++) {
    var pDate = String(payments[p].PaymentDate || "");
    var pMonth = pDate.substring(0, 7);
    var pAmt = parseFloat(payments[p].AmountPaid) || 0;

    for (var m = 0; m < months.length; m++) {
      if (months[m].key === pMonth) {
        months[m].total += pAmt;
        break;
      }
    }
  }

  return months;
}

/**
 * Generates custom reports based on criteria
 */
function generateReport(reportType, filters) {
  filters = filters || {};
  var students = getSheetData(CONFIG.SHEETS.STUDENTS);
  var payments = getSheetData(CONFIG.SHEETS.PAYMENTS);
  var ledgers = getSheetData(CONFIG.SHEETS.FEE_LEDGER);
  var courses = getSheetData(CONFIG.SHEETS.COURSES);

  var courseMap = {};
  for (var c = 0; c < courses.length; c++) {
    courseMap[courses[c].CourseID] = courses[c].CourseName;
  }

  var studentMap = {};
  for (var s = 0; s < students.length; s++) {
    studentMap[students[s].StudentID] = students[s];
  }

  var reportRows = [];
  var title = "";

  if (reportType === "DAILY_ADMISSIONS" || reportType === "MONTHLY_ADMISSIONS") {
    title = reportType === "DAILY_ADMISSIONS" ? "Daily Admissions Report" : "Monthly Admissions Report";
    var dateFilter = filters.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+5:30", "yyyy-MM-dd");
    var monthFilter = filters.month || dateFilter.substring(0, 7);

    for (var i = 0; i < students.length; i++) {
      var admDate = String(students[i].AdmissionDate || "");
      var match = reportType === "DAILY_ADMISSIONS" ? (admDate === dateFilter) : (admDate.indexOf(monthFilter) === 0);
      if (match) {
        reportRows.push({
          "Reg No": students[i].NICTRegistrationNumber,
          "Student Name": students[i].StudentName,
          "Mobile": students[i].Mobile,
          "Course": courseMap[students[i].CourseID] || students[i].CourseID,
          "Admission Date": admDate,
          "Fee": students[i].TotalCourseFee,
          "Status": students[i].StudentStatus
        });
      }
    }
  } else if (reportType === "DAILY_COLLECTION" || reportType === "MONTHLY_COLLECTION") {
    title = reportType === "DAILY_COLLECTION" ? "Daily Fee Collection Report" : "Monthly Fee Collection Report";
    var pDateFilter = filters.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+5:30", "yyyy-MM-dd");
    var pMonthFilter = filters.month || pDateFilter.substring(0, 7);

    for (var p = 0; p < payments.length; p++) {
      var payDate = String(payments[p].PaymentDate || "");
      var pMatch = reportType === "DAILY_COLLECTION" ? (payDate === pDateFilter) : (payDate.indexOf(pMonthFilter) === 0);
      if (pMatch) {
        var stuObj = studentMap[payments[p].StudentID] || {};
        reportRows.push({
          "Receipt No": payments[p].ReceiptNumber,
          "Date": payDate,
          "Student Name": stuObj.StudentName || "N/A",
          "Reg No": stuObj.NICTRegistrationNumber || "N/A",
          "Amount Paid": payments[p].AmountPaid,
          "Mode": payments[p].PaymentMode,
          "Txn Ref": payments[p].TransactionReference,
          "Verified By": payments[p].VerifiedBy
        });
      }
    }
  } else if (reportType === "OUTSTANDING_FEES") {
    title = "Outstanding Fee Dues Report";
    for (var l = 0; l < ledgers.length; l++) {
      var bal = parseFloat(ledgers[l].OutstandingBalance) || 0;
      if (bal > 0) {
        var sObj = studentMap[ledgers[l].StudentID] || {};
        reportRows.push({
          "Reg No": sObj.NICTRegistrationNumber || "N/A",
          "Student Name": sObj.StudentName || "N/A",
          "Mobile": sObj.Mobile || "N/A",
          "Course": courseMap[ledgers[l].CourseID] || ledgers[l].CourseID,
          "Total Payable": ledgers[l].TotalPayable,
          "Total Paid": ledgers[l].TotalPaid,
          "Outstanding Dues": bal,
          "Status": ledgers[l].PaymentStatus,
          "Last Payment Date": ledgers[l].LastPaymentDate || "None"
        });
      }
    }
  } else if (reportType === "COURSE_WISE_STUDENTS") {
    title = "Course-Wise Student Enrollment Report";
    for (var st = 0; st < students.length; st++) {
      if (!filters.courseId || students[st].CourseID === filters.courseId) {
        reportRows.push({
          "Reg No": students[st].NICTRegistrationNumber,
          "Student Name": students[st].StudentName,
          "Course": courseMap[students[st].CourseID] || students[st].CourseID,
          "Category": students[st].Category,
          "Mobile": students[st].Mobile,
          "Admission Date": students[st].AdmissionDate,
          "External Reg": students[st].ExternalRegistrationNumber || "N/A",
          "Status": students[st].StudentStatus
        });
      }
    }
  } else {
    // Default all payments transaction report
    title = "All Payment Transactions Report";
    for (var a = 0; a < payments.length; a++) {
      var stItem = studentMap[payments[a].StudentID] || {};
      reportRows.push({
        "Payment ID": payments[a].PaymentID,
        "Receipt No": payments[a].ReceiptNumber,
        "Date": payments[a].PaymentDate,
        "Student Name": stItem.StudentName || "N/A",
        "Reg No": stItem.NICTRegistrationNumber || "N/A",
        "Amount": payments[a].AmountPaid,
        "Mode": payments[a].PaymentMode,
        "Txn Ref": payments[a].TransactionReference,
        "Remarks": payments[a].Remarks
      });
    }
  }

  return {
    title: title,
    reportType: reportType,
    generatedAt: new Date().toISOString(),
    totalRows: reportRows.length,
    rows: reportRows
  };
}

/**
 * Converts report rows to Excel-compatible CSV string
 */
function exportReportToCSV(reportResult) {
  var rows = reportResult.rows;
  if (!rows || rows.length === 0) return "";

  var headers = Object.keys(rows[0]);
  var csvLines = [];

  // Header line
  csvLines.push(headers.map(function(h) { return '"' + h.replace(/"/g, '""') + '"'; }).join(","));

  // Data lines
  for (var i = 0; i < rows.length; i++) {
    var line = [];
    for (var h = 0; h < headers.length; h++) {
      var val = rows[i][headers[h]];
      if (val === undefined || val === null) val = "";
      line.push('"' + String(val).replace(/"/g, '""') + '"');
    }
    csvLines.push(line.join(","));
  }

  return csvLines.join("\r\n");
}
