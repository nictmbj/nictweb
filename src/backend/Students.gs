/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 *
 * Students.gs - Student Lifecycle, Sequential Registration Generator & Directory
 */

/**
 * Concurrency-safe Sequential NICT Registration Number Generator
 * Format: NICT2026-0001
 */
function getNextRegistrationNumber() {
  var lock = LockService.getScriptLock();
  try {
    // Wait up to 30 seconds for concurrent write locks
    lock.waitLock(30000);

    var currentYear = new Date().getFullYear();
    var prefix = CONFIG.INSTITUTE.REG_CODE_PREFIX + currentYear + "-";

    var students = getSheetData(CONFIG.SHEETS.STUDENTS);
    var maxSeq = 0;

    for (var i = 0; i < students.length; i++) {
      var reg = String(students[i].NICTRegistrationNumber || "");
      if (reg.indexOf(prefix) === 0) {
        var numStr = reg.substring(prefix.length);
        var num = parseInt(numStr, 10);
        if (!isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    }

    var nextSeq = maxSeq + 1;
    var padded = ("0000" + nextSeq).slice(-4);
    var nextRegNo = prefix + padded;

    // Update Setting record for reference
    updateRowData(CONFIG.SHEETS.SETTINGS, "SettingKey", "NEXT_REG_SEQ", { SettingValue: String(nextSeq + 1) });

    return nextRegNo;
  } catch (e) {
    Logger.log("Error generating registration number: " + e.message);
    throw new Error("Could not acquire lock to generate registration number. " + e.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Generates unique internal StudentID
 * Format: STU20260001
 */
function generateStudentID() {
  var currentYear = new Date().getFullYear();
  var students = getSheetData(CONFIG.SHEETS.STUDENTS);
  var nextNum = students.length + 1;
  return "STU" + currentYear + ("0000" + nextNum).slice(-4);
}

/**
 * Checks for duplicate student records
 */
function checkDuplicateStudent(mobile, email, studentName, dob) {
  var students = getSheetData(CONFIG.SHEETS.STUDENTS);
  var cleanMobile = mobile ? String(mobile).replace(/[^0-9]/g, "").slice(-10) : "";
  var cleanEmail = email ? String(email).trim().toLowerCase() : "";

  for (var i = 0; i < students.length; i++) {
    var s = students[i];
    var sMobile = s.Mobile ? String(s.Mobile).replace(/[^0-9]/g, "").slice(-10) : "";
    var sEmail = s.Email ? String(s.Email).trim().toLowerCase() : "";

    if (cleanMobile && sMobile === cleanMobile) {
      return { isDuplicate: true, reason: "Mobile number '" + mobile + "' already registered with Student: " + s.StudentName + " (" + s.NICTRegistrationNumber + ")" };
    }
    if (cleanEmail && sEmail === cleanEmail) {
      return { isDuplicate: true, reason: "Email '" + email + "' already registered with Student: " + s.StudentName + " (" + s.NICTRegistrationNumber + ")" };
    }
    if (studentName && dob && s.StudentName.toLowerCase() === studentName.toLowerCase() && s.DOB === dob) {
      return { isDuplicate: true, reason: "Student with identical name and date of birth already exists (" + s.NICTRegistrationNumber + ")" };
    }
  }

  return { isDuplicate: false };
}

/**
 * Creates a new student record, initializes fee ledger, and optionally creates drive folder
 */
function createStudent(data, sessionUser) {
  if (!data.StudentName) throw new Error("Student Name is required.");
  if (!data.CourseID) throw new Error("Course selection is required.");

  // Check duplicate
  var dupCheck = checkDuplicateStudent(data.Mobile, data.Email, data.StudentName, data.DOB);
  if (dupCheck.isDuplicate && !data.bypassDuplicateCheck) {
    return { success: false, duplicate: true, message: dupCheck.reason };
  }

  // Fetch Course details to ensure fee is not hardcoded
  var course = getCourseById(data.CourseID);
  if (!course) throw new Error("Selected course not found in Course Master: " + data.CourseID);

  var totalCourseFee = parseFloat(course.TotalFee) || 0;
  var discount = parseFloat(data.Discount) || 0;
  var netPayable = Math.max(0, totalCourseFee - discount);

  var studentId = generateStudentID();
  var nictRegNo = getNextRegistrationNumber();
  var timestamp = new Date().toISOString();
  var admissionDate = data.AdmissionDate || Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+5:30", "yyyy-MM-dd");

  // Determine External Registration Number
  var externalRegNo = data.ExternalRegistrationNumber ? String(data.ExternalRegistrationNumber).trim() : "";

  // Create student Drive folder if DriveService is active
  var folderUrl = "";
  try {
    var folderRes = createStudentDriveFolder(studentId, data.StudentName, nictRegNo);
    if (folderRes && folderRes.folderUrl) folderUrl = folderRes.folderUrl;
  } catch (err) {
    Logger.log("Drive folder creation note: " + err.message);
  }

  var studentRecord = {
    StudentID: studentId,
    AdmissionDate: admissionDate,
    StudentName: String(data.StudentName).trim(),
    FatherName: data.FatherName ? String(data.FatherName).trim() : "",
    MotherName: data.MotherName ? String(data.MotherName).trim() : "",
    DOB: data.DOB || "",
    Gender: data.Gender || "Male",
    Mobile: data.Mobile ? String(data.Mobile).trim() : "",
    WhatsApp: data.WhatsApp ? String(data.WhatsApp).trim() : (data.Mobile ? String(data.Mobile).trim() : ""),
    Email: data.Email ? String(data.Email).trim().toLowerCase() : "",
    Address: data.Address ? String(data.Address).trim() : "",
    District: data.District ? String(data.District).trim() : "Mayurbhanj",
    PIN: data.PIN ? String(data.PIN).trim() : "757003",
    Category: data.Category || "General",
    Qualification: data.Qualification || "10+2",
    CourseID: course.CourseID,
    BatchID: data.BatchID || "",
    TotalCourseFee: totalCourseFee,
    NICTRegistrationNumber: nictRegNo,
    ExternalRegistrationNumber: externalRegNo,
    StudentStatus: "Active",
    PhotoURL: data.PhotoURL || "",
    DocumentFolderURL: folderUrl,
    CreatedAt: timestamp,
    UpdatedAt: timestamp
  };

  appendRowData(CONFIG.SHEETS.STUDENTS, studentRecord);

  // Record Admission
  var admissionId = "ADM_" + studentId;
  var admissionRecord = {
    AdmissionID: admissionId,
    StudentID: studentId,
    AdmissionDate: admissionDate,
    CourseID: course.CourseID,
    BatchID: data.BatchID || "",
    CourseFee: totalCourseFee,
    AdmissionFee: parseFloat(course.AdmissionFee) || 0,
    Discount: discount,
    NetPayable: netPayable,
    InitialPayment: parseFloat(data.InitialPayment) || 0,
    ReceiptNumber: data.InitialReceiptNumber || "",
    AdmissionFormURL: data.AdmissionFormURL || "",
    PaymentReceiptURL: data.PaymentReceiptURL || "",
    CreatedAt: timestamp
  };
  appendRowData(CONFIG.SHEETS.ADMISSIONS, admissionRecord);

  // Initialize FeeLedger entry
  var ledgerId = "LED_" + studentId;
  var initialPayment = parseFloat(data.InitialPayment) || 0;
  var initialStatus = CONFIG.PAYMENT_STATUS.UNPAID;
  if (initialPayment >= netPayable && netPayable > 0) {
    initialStatus = CONFIG.PAYMENT_STATUS.FULLY_PAID;
  } else if (initialPayment > 0) {
    initialStatus = CONFIG.PAYMENT_STATUS.PARTIALLY_PAID;
  }

  var ledgerRecord = {
    LedgerID: ledgerId,
    StudentID: studentId,
    CourseID: course.CourseID,
    TotalPayable: netPayable,
    TotalPaid: initialPayment,
    OutstandingBalance: Math.max(0, netPayable - initialPayment),
    LastPaymentDate: initialPayment > 0 ? admissionDate : "",
    PaymentStatus: initialStatus,
    UpdatedAt: timestamp
  };
  appendRowData(CONFIG.SHEETS.FEE_LEDGER, ledgerRecord);

  // If initial payment was made, record payment transaction
  if (initialPayment > 0) {
    recordPaymentTransaction({
      StudentID: studentId,
      PaymentDate: admissionDate,
      ReceiptNumber: data.InitialReceiptNumber || getNextReceiptNumber(),
      AmountPaid: initialPayment,
      PaymentMode: data.InitialPaymentMode || "Cash",
      TransactionReference: data.InitialTransactionReference || "Admission Initial Payment",
      CourseID: course.CourseID,
      Remarks: "Initial admission payment",
      ReceiptImageURL: data.PaymentReceiptURL || "",
      OCRConfidence: 1.0,
      VerifiedBy: sessionUser ? sessionUser.username : "Staff"
    }, sessionUser);
  }

  logAudit(sessionUser ? sessionUser.userId : "SYSTEM", sessionUser ? sessionUser.username : "Staff", "CREATE_STUDENT", "Student", studentId, "Registered student: " + studentRecord.StudentName + " (" + nictRegNo + ")", "Success");

  return {
    success: true,
    student: studentRecord,
    admission: admissionRecord,
    ledger: ledgerRecord,
    message: "Student successfully enrolled with NICT Registration No: " + nictRegNo
  };
}

/**
 * Updates student information including External Registration Numbers
 */
function updateStudent(studentId, updateData, sessionUser) {
  var students = getSheetData(CONFIG.SHEETS.STUDENTS);
  var existing = null;
  for (var i = 0; i < students.length; i++) {
    if (students[i].StudentID === studentId) {
      existing = students[i];
      break;
    }
  }

  if (!existing) throw new Error("Student not found: " + studentId);

  var timestamp = new Date().toISOString();
  var updateFields = {
    StudentName: updateData.StudentName !== undefined ? String(updateData.StudentName).trim() : existing.StudentName,
    FatherName: updateData.FatherName !== undefined ? String(updateData.FatherName).trim() : existing.FatherName,
    MotherName: updateData.MotherName !== undefined ? String(updateData.MotherName).trim() : existing.MotherName,
    DOB: updateData.DOB !== undefined ? updateData.DOB : existing.DOB,
    Gender: updateData.Gender !== undefined ? updateData.Gender : existing.Gender,
    Mobile: updateData.Mobile !== undefined ? String(updateData.Mobile).trim() : existing.Mobile,
    WhatsApp: updateData.WhatsApp !== undefined ? String(updateData.WhatsApp).trim() : existing.WhatsApp,
    Email: updateData.Email !== undefined ? String(updateData.Email).trim().toLowerCase() : existing.Email,
    Address: updateData.Address !== undefined ? String(updateData.Address).trim() : existing.Address,
    District: updateData.District !== undefined ? String(updateData.District).trim() : existing.District,
    PIN: updateData.PIN !== undefined ? String(updateData.PIN).trim() : existing.PIN,
    Category: updateData.Category !== undefined ? updateData.Category : existing.Category,
    Qualification: updateData.Qualification !== undefined ? updateData.Qualification : existing.Qualification,
    BatchID: updateData.BatchID !== undefined ? updateData.BatchID : existing.BatchID,
    ExternalRegistrationNumber: updateData.ExternalRegistrationNumber !== undefined ? String(updateData.ExternalRegistrationNumber).trim() : existing.ExternalRegistrationNumber,
    StudentStatus: updateData.StudentStatus !== undefined ? updateData.StudentStatus : existing.StudentStatus,
    PhotoURL: updateData.PhotoURL !== undefined ? updateData.PhotoURL : existing.PhotoURL,
    UpdatedAt: timestamp
  };

  updateRowData(CONFIG.SHEETS.STUDENTS, "StudentID", studentId, updateFields);
  logAudit(sessionUser ? sessionUser.userId : "SYSTEM", sessionUser ? sessionUser.username : "Staff", "UPDATE_STUDENT", "Student", studentId, "Updated student record for " + existing.StudentName, "Success");

  return { success: true, updated: updateFields };
}

/**
 * Searches students by Name, NICT Reg No, Mobile, NIELIT No, OKCL Learner Code, Course
 */
function searchStudents(query) {
  var students = getSheetData(CONFIG.SHEETS.STUDENTS);
  var courses = getSheetData(CONFIG.SHEETS.COURSES);
  var courseMap = {};
  for (var c = 0; c < courses.length; c++) {
    courseMap[courses[c].CourseID] = courses[c].CourseName;
  }

  if (!query || String(query).trim() === "") {
    // Return all students enriched with CourseName
    return students.map(function(s) {
      s.CourseName = courseMap[s.CourseID] || s.CourseID;
      return s;
    });
  }

  var q = String(query).trim().toLowerCase();
  var matches = [];

  for (var i = 0; i < students.length; i++) {
    var s = students[i];
    var sName = String(s.StudentName || "").toLowerCase();
    var sReg = String(s.NICTRegistrationNumber || "").toLowerCase();
    var sExt = String(s.ExternalRegistrationNumber || "").toLowerCase();
    var sMob = String(s.Mobile || "").toLowerCase();
    var sEmail = String(s.Email || "").toLowerCase();
    var sId = String(s.StudentID || "").toLowerCase();
    var cName = String(courseMap[s.CourseID] || "").toLowerCase();

    if (sName.indexOf(q) !== -1 ||
        sReg.indexOf(q) !== -1 ||
        sExt.indexOf(q) !== -1 ||
        sMob.indexOf(q) !== -1 ||
        sEmail.indexOf(q) !== -1 ||
        sId.indexOf(q) !== -1 ||
        cName.indexOf(q) !== -1) {
      s.CourseName = courseMap[s.CourseID] || s.CourseID;
      matches.push(s);
    }
  }

  return matches;
}

/**
 * Retrieves full 360-degree Student Profile
 */
function getStudentProfile(studentId) {
  var students = getSheetData(CONFIG.SHEETS.STUDENTS);
  var student = null;
  for (var i = 0; i < students.length; i++) {
    if (students[i].StudentID === studentId || students[i].NICTRegistrationNumber === studentId) {
      student = students[i];
      break;
    }
  }

  if (!student) throw new Error("Student not found: " + studentId);

  var course = getCourseById(student.CourseID);
  student.CourseName = course ? course.CourseName : student.CourseID;
  student.CourseDetails = course;

  // Get Admission record
  var admissions = getSheetData(CONFIG.SHEETS.ADMISSIONS);
  var admission = null;
  for (var a = 0; a < admissions.length; a++) {
    if (admissions[a].StudentID === student.StudentID) {
      admission = admissions[a];
      break;
    }
  }

  // Get Fee Ledger
  var ledger = getStudentLedger(student.StudentID);

  // Get Payment History
  var payments = getStudentPayments(student.StudentID);

  // Get Documents
  var documents = getStudentDocuments(student.StudentID);

  return {
    student: student,
    admission: admission,
    ledger: ledger,
    payments: payments,
    documents: documents
  };
}
