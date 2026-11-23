/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 *
 * Automation.gs - Google Apps Script Triggers, Automated Backups & Daily Summaries
 */

/**
 * Sets up scheduled automation triggers:
 * 1. Daily fee & admission summary (Runs at 8:00 PM every evening)
 * 2. Weekly database backup (Runs every Sunday night)
 */
function setupScheduledTriggers() {
  // Remove existing triggers to avoid duplicates
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    var fn = triggers[i].getHandlerFunction();
    if (fn === "dailySummaryJob" || fn === "weeklyBackupJob") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }

  // 1. Daily summary at 8:00 PM
  ScriptApp.newTrigger("dailySummaryJob")
    .timeBased()
    .atHour(20)
    .everyDays(1)
    .create();

  // 2. Weekly backup on Sundays
  ScriptApp.newTrigger("weeklyBackupJob")
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .atHour(23)
    .create();

  return {
    success: true,
    message: "Automated daily summary and weekly backup triggers installed successfully."
  };
}

/**
 * Daily summary job: Calculates day's collection and admissions, logs notification
 */
function dailySummaryJob() {
  var metrics = getDashboardMetrics();
  var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+5:30", "yyyy-MM-dd");

  var notifId = "NOTIF_" + Date.now();
  appendRowData(CONFIG.SHEETS.NOTIFICATIONS, {
    NotificationID: notifId,
    RecipientType: "Admin",
    RecipientID: "admin",
    Title: "Daily Summary for " + today,
    Message: "Today's Collection: ₹" + metrics.kpis.todayCollection.toLocaleString("en-IN") + " | Total Outstanding: ₹" + metrics.kpis.totalOutstanding.toLocaleString("en-IN"),
    Channel: "InApp",
    Status: "Unread",
    SentAt: new Date().toISOString()
  });

  logAudit("SYSTEM", "Trigger", "DAILY_SUMMARY_CRON", "System", "DailySummary", "Daily summary generated for " + today, "Success");
}

/**
 * Weekly backup job: Creates an exact copy of the database spreadsheet in Drive
 */
function weeklyBackupJob() {
  var ss = getSpreadsheet();
  if (!ss) return;

  var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+5:30", "yyyyMMdd");
  var backupName = "NICT_STUDENT360_BACKUP_" + today;

  var reportsFolder = getDriveSubfolder("Reports");
  var backupFile = DriveApp.getFileById(ss.getId()).makeCopy(backupName, reportsFolder);

  logAudit("SYSTEM", "Trigger", "WEEKLY_BACKUP_CRON", "Drive", backupFile.getId(), "Database backup created: " + backupName, "Success");
}
