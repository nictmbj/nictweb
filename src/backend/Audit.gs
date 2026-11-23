/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 *
 * Audit.gs - Security Auditing, Action Logging & Integrity Protection
 */

/**
 * Records an immutable audit log entry
 */
function logAudit(userId, username, action, entityType, entityId, details, status) {
  try {
    var timestamp = new Date().toISOString();
    var logId = "LOG_" + Date.now() + "_" + Math.floor(Math.random() * 1000);

    appendRowData(CONFIG.SHEETS.AUDIT_LOGS, {
      LogID: logId,
      Timestamp: timestamp,
      UserID: userId || "SYSTEM",
      Username: username || "System",
      Action: action,
      EntityType: entityType || "General",
      EntityID: entityId || "",
      Details: typeof details === "object" ? JSON.stringify(details) : String(details),
      Status: status || "Success"
    });
  } catch (e) {
    Logger.log("Audit logging error (non-fatal): " + e.message);
  }
}

/**
 * Retrieves recent audit logs
 */
function getRecentAuditLogs(limit) {
  limit = limit || 50;
  var logs = getSheetData(CONFIG.SHEETS.AUDIT_LOGS);
  logs.reverse();
  return logs.slice(0, limit);
}
