/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 *
 * Database.gs - Google Sheets Database Schema, Initialization, and Low-Level Access
 */

var SCHEMAS = {
  Students: [
    "StudentID", "AdmissionDate", "StudentName", "FatherName", "MotherName",
    "DOB", "Gender", "Mobile", "WhatsApp", "Email", "Address", "District",
    "PIN", "Category", "Qualification", "CourseID", "BatchID", "TotalCourseFee",
    "NICTRegistrationNumber", "ExternalRegistrationNumber", "StudentStatus",
    "PhotoURL", "DocumentFolderURL", "CreatedAt", "UpdatedAt"
  ],
  Courses: [
    "CourseID", "CourseCode", "CourseName", "Category", "DurationMonths",
    "TotalFee", "AdmissionFee", "InstallmentAllowed", "Eligibility", "Status",
    "CreatedAt", "UpdatedAt"
  ],
  Admissions: [
    "AdmissionID", "StudentID", "AdmissionDate", "CourseID", "BatchID",
    "CourseFee", "AdmissionFee", "Discount", "NetPayable", "InitialPayment",
    "ReceiptNumber", "AdmissionFormURL", "PaymentReceiptURL", "CreatedAt"
  ],
  Payments: [
    "PaymentID", "StudentID", "PaymentDate", "ReceiptNumber", "AmountPaid",
    "PaymentMode", "TransactionReference", "CourseID", "Remarks",
    "ReceiptImageURL", "OCRConfidence", "VerifiedBy", "CreatedAt"
  ],
  FeeLedger: [
    "LedgerID", "StudentID", "CourseID", "TotalPayable", "TotalPaid",
    "OutstandingBalance", "LastPaymentDate", "PaymentStatus", "UpdatedAt"
  ],
  Batches: [
    "BatchID", "BatchName", "CourseID", "StartDate", "EndDate", "Timing",
    "MaxStudents", "CurrentStudents", "Status", "CreatedAt"
  ],
  Users: [
    "UserID", "Username", "PasswordHash", "Salt", "FullName", "Email",
    "Role", "Status", "LastLogin", "CreatedAt"
  ],
  Documents: [
    "DocumentID", "StudentID", "DocumentType", "DocumentName", "FileURL",
    "FileID", "UploadedBy", "UploadedAt"
  ],
  Notifications: [
    "NotificationID", "RecipientType", "RecipientID", "Title", "Message",
    "Channel", "Status", "SentAt"
  ],
  Settings: [
    "SettingKey", "SettingValue", "Description", "Category", "UpdatedAt"
  ],
  AuditLogs: [
    "LogID", "Timestamp", "UserID", "Username", "Action", "EntityType",
    "EntityID", "Details", "Status"
  ]
};

/**
 * Returns the active Spreadsheet instance.
 * Checks script properties for an existing spreadsheet ID, or opens active spreadsheet.
 */
function getSpreadsheet() {
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty("NICT_SPREADSHEET_ID");
  if (sheetId) {
    try {
      return SpreadsheetApp.openById(sheetId);
    } catch (e) {
      Logger.log("Could not open spreadsheet by ID: " + e.message);
    }
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * One-click Setup Function:
 * Creates all 11 sheets with professional header styling, freezes rows,
 * seeds the central Course Master, default Admin user, and System Settings.
 */
function setupDatabase(existingSpreadsheetId) {
  var ss;
  var props = PropertiesService.getScriptProperties();

  if (existingSpreadsheetId) {
    ss = SpreadsheetApp.openById(existingSpreadsheetId);
    props.setProperty("NICT_SPREADSHEET_ID", existingSpreadsheetId);
  } else {
    var storedId = props.getProperty("NICT_SPREADSHEET_ID");
    if (storedId) {
      try {
        ss = SpreadsheetApp.openById(storedId);
      } catch (e) {
        ss = null;
      }
    }
    if (!ss) {
      ss = SpreadsheetApp.create("NICT STUDENT360 Database");
      props.setProperty("NICT_SPREADSHEET_ID", ss.getId());
    }
  }

  var createdSheets = [];

  // Iterate over all schema definitions
  for (var sheetName in SCHEMAS) {
    var headers = SCHEMAS[sheetName];
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    // Set headers if sheet is empty or headers missing
    var currentLastCol = sheet.getLastColumn();
    if (currentLastCol === 0) {
      sheet.appendRow(headers);
    } else {
      // Check first row
      var existingHeaders = sheet.getRange(1, 1, 1, currentLastCol).getValues()[0];
      if (existingHeaders.length < headers.length || existingHeaders[0] === "") {
        sheet.clear();
        sheet.appendRow(headers);
      }
    }

    // Apply header formatting: Deep Navy background (#1a365d), White bold text
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground("#1a365d");
    headerRange.setFontColor("#ffffff");
    headerRange.setFontWeight("bold");
    headerRange.setFontFamily("Roboto, Arial, sans-serif");
    headerRange.setFontSize(10);
    headerRange.setHorizontalAlignment("center");
    headerRange.setVerticalAlignment("middle");
    sheet.setRowHeight(1, 35);
    sheet.setFrozenRows(1);

    createdSheets.push(sheetName);
  }

  // Remove default "Sheet1" if it exists and is unused
  var defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet && ss.getSheets().length > 1) {
    try {
      ss.deleteSheet(defaultSheet);
    } catch (e) {
      // Ignore if cannot delete
    }
  }

  // Seed Course Master if empty
  seedCourses(ss);

  // Seed Default Admin User if empty
  seedDefaultAdmin(ss);

  // Seed Default Batches if empty
  seedDefaultBatches(ss);

  // Seed Default Settings if empty
  seedDefaultSettings(ss);

  return {
    success: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    sheets: createdSheets,
    message: "NICT STUDENT360 Database successfully initialized with all 11 sheets."
  };
}

/**
 * Seeds Central Course Master from CONFIG
 */
function seedCourses(ss) {
  var sheet = ss.getSheetByName(CONFIG.SHEETS.COURSES);
  if (!sheet) return;
  if (sheet.getLastRow() > 1) return; // Already seeded

  var timestamp = new Date().toISOString();
  var rows = [];

  for (var i = 0; i < CONFIG.DEFAULT_COURSES.length; i++) {
    var c = CONFIG.DEFAULT_COURSES[i];
    rows.push([
      c.CourseID,
      c.CourseCode,
      c.CourseName,
      c.Category,
      c.DurationMonths,
      c.TotalFee,
      c.AdmissionFee,
      c.InstallmentAllowed,
      c.Eligibility,
      c.Status,
      timestamp,
      timestamp
    ]);
  }

  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
}

/**
 * Seeds default administrator user
 */
function seedDefaultAdmin(ss) {
  var sheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
  if (!sheet) return;
  if (sheet.getLastRow() > 1) return; // Already exists

  var salt = "nict_salt_" + Math.random().toString(36).substring(2, 10);
  // Default password: admin@nict2026
  var passwordHash = hashPassword("admin@nict2026", salt);
  var timestamp = new Date().toISOString();

  sheet.appendRow([
    "USR_001",
    "admin",
    passwordHash,
    salt,
    "NICT Administrator",
    "admin@nictbaripada.org",
    "Admin",
    "Active",
    timestamp,
    timestamp
  ]);
}

/**
 * Seeds default batches
 */
function seedDefaultBatches(ss) {
  var sheet = ss.getSheetByName(CONFIG.SHEETS.BATCHES);
  if (!sheet) return;
  if (sheet.getLastRow() > 1) return;

  var timestamp = new Date().toISOString();
  var defaultBatches = [
    ["BTC_001", "Morning Batch A (07:00 AM - 09:00 AM)", "CRS_NIELIT_O", "2026-01-10", "2026-12-31", "07:00 AM - 09:00 AM", 30, 0, "Active", timestamp],
    ["BTC_002", "Mid-day Batch B (10:00 AM - 12:00 PM)", "CRS_OKCL_OSCIT", "2026-02-01", "2026-04-30", "10:00 AM - 12:00 PM", 25, 0, "Active", timestamp],
    ["BTC_003", "Afternoon Batch C (02:00 PM - 04:00 PM)", "CRS_NICT_DCA", "2026-01-15", "2026-07-15", "02:00 PM - 04:00 PM", 25, 0, "Active", timestamp],
    ["BTC_004", "Evening Batch D (05:00 PM - 07:00 PM)", "CRS_NIELIT_O", "2026-01-10", "2026-12-31", "05:00 PM - 07:00 PM", 30, 0, "Active", timestamp]
  ];

  sheet.getRange(2, 1, defaultBatches.length, defaultBatches[0].length).setValues(defaultBatches);
}

/**
 * Seeds default system settings
 */
function seedDefaultSettings(ss) {
  var sheet = ss.getSheetByName(CONFIG.SHEETS.SETTINGS);
  if (!sheet) return;
  if (sheet.getLastRow() > 1) return;

  var timestamp = new Date().toISOString();
  var settings = [
    ["INSTITUTE_NAME", CONFIG.INSTITUTE.NAME, "Full Institute Name", "General", timestamp],
    ["INSTITUTE_ADDRESS", CONFIG.INSTITUTE.ADDRESS + " – " + CONFIG.INSTITUTE.PIN, "Full Address", "General", timestamp],
    ["INSTITUTE_EMAIL", CONFIG.INSTITUTE.EMAIL, "Contact Email", "General", timestamp],
    ["INSTITUTE_PHONE", CONFIG.INSTITUTE.PHONE, "Contact Phone", "General", timestamp],
    ["OCR_PROVIDER", CONFIG.OCR.PROVIDER, "Active OCR/AI Provider", "OCR", timestamp],
    ["OCR_API_KEY", "", "Google Cloud Vision / Gemini AI API Key", "OCR", timestamp],
    ["NEXT_REG_SEQ", "1", "Sequential Counter for NICT Registration Numbers", "Registration", timestamp],
    ["NEXT_RECEIPT_SEQ", "1001", "Sequential Counter for Payment Receipts", "Fees", timestamp],
    ["DRIVE_ROOT_FOLDER_ID", "", "Google Drive Root Folder ID for Student Records", "Drive", timestamp],
    ["ALLOW_INSTALLMENTS", "true", "Enable installment fee payments", "Fees", timestamp]
  ];

  sheet.getRange(2, 1, settings.length, settings[0].length).setValues(settings);
}

/**
 * Generic Sheet Query Helper: Returns all rows as an array of JavaScript objects
 */
function getSheetData(sheetName) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];

  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) return [];

  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();

  var result = [];
  for (var r = 0; r < data.length; r++) {
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var val = data[r][c];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone() || "GMT+5:30", "yyyy-MM-dd");
      }
      obj[headers[c]] = val;
    }
    obj._rowIndex = r + 2; // 1-based sheet row index
    result.push(obj);
  }
  return result;
}

/**
 * Appends a row object to a sheet matching the schema order
 */
function appendRowData(sheetName, dataObj) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error("Sheet '" + sheetName + "' not found.");

  var headers = SCHEMAS[sheetName];
  if (!headers) {
    headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  }

  var row = [];
  for (var i = 0; i < headers.length; i++) {
    var key = headers[i];
    var val = dataObj[key];
    row.push(val !== undefined && val !== null ? val : "");
  }

  sheet.appendRow(row);
  return sheet.getLastRow();
}

/**
 * Updates an existing row in a sheet by matching a key-value pair
 */
function updateRowData(sheetName, keyField, keyValue, updateObj) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error("Sheet '" + sheetName + "' not found.");

  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1) return false;

  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var keyColIndex = headers.indexOf(keyField);
  if (keyColIndex === -1) throw new Error("Key field '" + keyField + "' not in headers.");

  var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();

  for (var r = 0; r < values.length; r++) {
    if (String(values[r][keyColIndex]) === String(keyValue)) {
      var rowIndex = r + 2;
      for (var k in updateObj) {
        var colIndex = headers.indexOf(k);
        if (colIndex !== -1) {
          sheet.getRange(rowIndex, colIndex + 1).setValue(updateObj[k]);
        }
      }
      return true;
    }
  }
  return false;
}
