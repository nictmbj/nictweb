/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 *
 * DriveService.gs - Google Drive Folder Hierarchy & Document Management
 */

/**
 * Initializes Google Drive folder structure:
 * NICT STUDENT RECORDS/
 *   ├── Admissions/
 *   ├── Student Photographs/
 *   ├── Admission Forms/
 *   ├── Payment Receipts/
 *   ├── Certificates/
 *   └── Reports/
 */
function setupDriveFolders() {
  var rootName = CONFIG.DRIVE_FOLDERS.ROOT;
  var rootFolder;

  // Search if root folder already exists
  var existingFolders = DriveApp.getFoldersByName(rootName);
  if (existingFolders.hasNext()) {
    rootFolder = existingFolders.next();
  } else {
    rootFolder = DriveApp.createFolder(rootName);
    rootFolder.setDescription("NICT Baripada - Central Student Records and Scanned Documents Archive");
  }

  var rootId = rootFolder.getId();
  var props = PropertiesService.getScriptProperties();
  props.setProperty("DRIVE_ROOT_FOLDER_ID", rootId);
  updateRowData(CONFIG.SHEETS.SETTINGS, "SettingKey", "DRIVE_ROOT_FOLDER_ID", { SettingValue: rootId });

  var subfolderMap = {};

  for (var i = 0; i < CONFIG.DRIVE_FOLDERS.SUBFOLDERS.length; i++) {
    var subName = CONFIG.DRIVE_FOLDERS.SUBFOLDERS[i];
    var subIter = rootFolder.getFoldersByName(subName);
    var subFolder;
    if (subIter.hasNext()) {
      subFolder = subIter.next();
    } else {
      subFolder = rootFolder.createFolder(subName);
    }
    subfolderMap[subName] = {
      id: subFolder.getId(),
      url: subFolder.getUrl()
    };
    props.setProperty("DRIVE_FOLDER_" + subName.replace(/\s+/g, "_").toUpperCase(), subFolder.getId());
  }

  return {
    success: true,
    rootFolderId: rootId,
    rootFolderUrl: rootFolder.getUrl(),
    subfolders: subfolderMap,
    message: "Google Drive folder hierarchy successfully created for NICT Student360."
  };
}

/**
 * Retrieves a designated subfolder by name
 */
function getDriveSubfolder(subfolderName) {
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty("DRIVE_FOLDER_" + subfolderName.replace(/\s+/g, "_").toUpperCase());

  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {
      Logger.log("Could not find folder by ID, checking by name: " + e.message);
    }
  }

  // Fallback: search in root folder
  var rootId = props.getProperty("DRIVE_ROOT_FOLDER_ID");
  var rootFolder;
  if (rootId) {
    try { rootFolder = DriveApp.getFolderById(rootId); } catch(e){}
  }
  if (!rootFolder) {
    var roots = DriveApp.getFoldersByName(CONFIG.DRIVE_FOLDERS.ROOT);
    if (roots.hasNext()) rootFolder = roots.next();
  }

  if (rootFolder) {
    var subs = rootFolder.getFoldersByName(subfolderName);
    if (subs.hasNext()) return subs.next();
    return rootFolder.createFolder(subfolderName);
  }

  // If no root exists, create one
  var setupRes = setupDriveFolders();
  return DriveApp.getFolderById(setupRes.subfolders[subfolderName].id);
}

/**
 * Creates an individual folder for an enrolled student
 */
function createStudentDriveFolder(studentId, studentName, regNo) {
  var admissionsFolder = getDriveSubfolder("Admissions");
  var folderName = studentId + " - " + studentName + " (" + regNo + ")";

  var existing = admissionsFolder.getFoldersByName(folderName);
  var studentFolder;
  if (existing.hasNext()) {
    studentFolder = existing.next();
  } else {
    studentFolder = admissionsFolder.createFolder(folderName);
  }

  return {
    folderId: studentFolder.getId(),
    folderUrl: studentFolder.getUrl()
  };
}

/**
 * Saves a base64 encoded file into a designated Drive subfolder
 * and logs it in the Documents sheet
 */
function saveBase64ToDrive(base64Data, fileName, subfolderName, studentId, docType, sessionUser) {
  if (!base64Data) throw new Error("No file data provided.");

  var contentType = "image/jpeg";
  var cleanBase64 = base64Data;

  // Extract content type if data URI
  var matches = base64Data.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
  if (matches) {
    contentType = matches[1];
    cleanBase64 = matches[2];
  }

  var bytes = Utilities.base64Decode(cleanBase64);
  var blob = Utilities.newBlob(bytes, contentType, fileName);

  var targetFolder = getDriveSubfolder(subfolderName || "Documents");
  var file = targetFolder.createFile(blob);

  // Set file permissions: editable by domain / viewable by link
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var fileUrl = file.getUrl();
  var fileId = file.getId();
  var timestamp = new Date().toISOString();

  // Log in Documents sheet if studentId is given
  if (studentId) {
    var docId = "DOC_" + Date.now();
    appendRowData(CONFIG.SHEETS.DOCUMENTS, {
      DocumentID: docId,
      StudentID: studentId,
      DocumentType: docType || subfolderName || "Other",
      DocumentName: fileName,
      FileURL: fileUrl,
      FileID: fileId,
      UploadedBy: sessionUser ? sessionUser.username : "Staff",
      UploadedAt: timestamp
    });
  }

  return {
    success: true,
    fileId: fileId,
    fileUrl: fileUrl,
    viewUrl: "https://drive.google.com/uc?export=view&id=" + fileId,
    name: fileName
  };
}

/**
 * Gets all documents associated with a student
 */
function getStudentDocuments(studentId) {
  var docs = getSheetData(CONFIG.SHEETS.DOCUMENTS);
  var results = [];
  for (var i = 0; i < docs.length; i++) {
    if (docs[i].StudentID === studentId) {
      results.push(docs[i]);
    }
  }
  return results;
}
