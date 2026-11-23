/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 * Tulasichoura, Takatpur, Baripada, Mayurbhanj, Odisha – 757003
 *
 * Code.gs - Google Apps Script Web App Entrypoint, Router & API Endpoints
 */

/**
 * Serves the Web App UI or handles GET API requests
 */
function doGet(e) {
  // If API request
  if (e && e.parameter && e.parameter.api === "true") {
    return handleApiRequest("GET", e.parameter, null);
  }

  // Serve Single Page Application
  var template = HtmlService.createTemplateFromFile("Index");
  template.institute = CONFIG.INSTITUTE;

  var output = template.evaluate()
    .setTitle("NICT STUDENT360 | Admission & Fee Management System")
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  return output;
}

/**
 * Handles incoming JSON POST API calls
 */
function doPost(e) {
  var postData = null;
  if (e && e.postData && e.postData.contents) {
    try {
      postData = JSON.parse(e.postData.contents);
    } catch (err) {
      return jsonResponse({ success: false, message: "Invalid JSON body: " + err.message });
    }
  }
  return handleApiRequest("POST", e ? e.parameter : {}, postData);
}

/**
 * Central API Router
 */
function handleApiRequest(method, queryParams, body) {
  var action = (body && body.action) || (queryParams && queryParams.action);
  var token = (body && body.token) || (queryParams && queryParams.token);

  try {
    var result = null;

    // Public / Unauthenticated actions
    if (action === "login") {
      result = authenticateUser(body.username, body.password);
      return jsonResponse(result);
    } else if (action === "ping") {
      return jsonResponse({ success: true, message: "NICT STUDENT360 API is online", time: new Date().toISOString() });
    }

    // Authenticated actions (or local development mode)
    var sessionUser = null;
    if (token) {
      var authCheck = validateSessionToken(token);
      if (authCheck.valid) {
        sessionUser = authCheck;
      }
    }

    switch (action) {
      // System & Setup
      case "setupDatabase":
        result = setupDatabase(body ? body.spreadsheetId : null);
        break;

      case "setupDriveFolders":
        result = setupDriveFolders();
        break;

      case "setupTriggers":
        result = setupScheduledTriggers();
        break;

      case "getSettings":
        result = { success: true, settings: getSheetData(CONFIG.SHEETS.SETTINGS) };
        break;

      // Dashboard
      case "getDashboardMetrics":
        result = { success: true, data: getDashboardMetrics() };
        break;

      // Courses
      case "getAllCourses":
        result = { success: true, courses: getAllCourses(body ? body.activeOnly : false) };
        break;

      case "addCourse":
        requireRole(token, ["Admin"]);
        result = addCourse(body.courseData, sessionUser);
        break;

      case "updateCourse":
        requireRole(token, ["Admin"]);
        result = updateCourse(body.courseId, body.courseData, sessionUser);
        break;

      // Students
      case "searchStudents":
        result = { success: true, students: searchStudents(body ? body.query : "") };
        break;

      case "getStudentProfile":
        result = { success: true, profile: getStudentProfile(body.studentId) };
        break;

      case "createStudent":
        result = createStudent(body.studentData, sessionUser);
        break;

      case "updateStudent":
        result = updateStudent(body.studentId, body.updateData, sessionUser);
        break;

      // Fees & Payments
      case "recordPayment":
        result = recordPaymentTransaction(body.paymentData, sessionUser);
        break;

      case "getStudentLedger":
        result = { success: true, ledger: getStudentLedger(body.studentId) };
        break;

      case "getReceiptPrintData":
        result = { success: true, data: getPaymentReceiptPrintData(body.paymentId) };
        break;

      // AI & OCR Scanning
      case "scanAdmissionFormOCR":
        result = processAdmissionFormOCR(body.base64Image);
        break;

      case "scanPaymentReceiptOCR":
        result = processPaymentReceiptOCR(body.base64Image);
        break;

      // Document Upload
      case "uploadDocument":
        result = saveBase64ToDrive(body.base64Data, body.fileName, body.folderName, body.studentId, body.docType, sessionUser);
        break;

      // Reports
      case "generateReport":
        result = { success: true, report: generateReport(body.reportType, body.filters) };
        break;

      case "exportReportCSV":
        var rep = generateReport(body.reportType, body.filters);
        var csv = exportReportToCSV(rep);
        result = { success: true, csv: csv, title: rep.title };
        break;

      // Audit Logs
      case "getAuditLogs":
        requireRole(token, ["Admin"]);
        result = { success: true, logs: getRecentAuditLogs(body ? body.limit : 50) };
        break;

      // Batches
      case "getBatches":
        result = { success: true, batches: getSheetData(CONFIG.SHEETS.BATCHES) };
        break;

      default:
        return jsonResponse({ success: false, message: "Unknown action: " + action });
    }

    return jsonResponse(result);
  } catch (err) {
    Logger.log("API Error [" + action + "]: " + err.message);
    return jsonResponse({ success: false, error: err.message });
  }
}

/**
 * Returns JSON output response with CORS headers
 */
function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Helper to include files inside HTML template (for CSS and JS modularization in Apps Script)
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
