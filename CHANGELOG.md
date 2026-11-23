# CHANGELOG

All notable changes to the **NICT STUDENT360** application are documented in this file.

## [1.0.0] - 2026-11-23

### Added
- **Core Architecture & Backend**:
  - Implemented `Config.gs` defining institute parameters, 11 database schemas, and default course master data.
  - Implemented `Database.gs` providing automatic Google Sheets database creation, navy blue header formatting (`#1a365d`), freeze row rules, and table CRUD helpers.
  - Implemented `Auth.gs` providing SHA-256 password hashing with salt, session token generation, role verification (`Admin`, `Staff`, `Accountant`), and login auditing.
  - Implemented `Courses.gs` creating a central, configurable Course Master initializing NIELIT O Level (₹20,800), OKCL OS-CIT (₹4,000), OS-CIT A (₹9,000), OS-CIT A+ (₹19,000), OKCL OCOC (₹5,000), DPCS (₹7,500), DCA (₹6,500), DCOP (₹6,000), and PGDCA (₹14,500).
  - Implemented `Students.gs` with concurrency-safe sequential registration number generation (`NICT2026-0001` format via `LockService`), duplicate student detection, and external registration management.
  - Implemented `Fees.gs` providing transaction-based payment accounting, atomic FeeLedger synchronization, duplicate receipt number and transaction reference protection, and Indian currency word formatting.
  - Implemented `OCRService.gs` integrating Gemini Vision API / Google Cloud Vision with confidence scoring, fallback document parser, and multi-criteria student matching.
  - Implemented `DriveService.gs` creating `NICT STUDENT RECORDS/` folder hierarchy and document archive subfolders.
  - Implemented `Reports.gs` generating daily/monthly admissions, fee collections, outstanding dues, and Excel-compatible CSV exports.
  - Implemented `Audit.gs` for tamper-evident security audit logging.
  - Implemented `Automation.gs` installing scheduled time-driven triggers for daily summaries and weekly backups.
  - Implemented `Code.gs` serving Web App UI and central REST API routing.
  - Implemented `appsscript.json` defining V8 runtime, time zone (`Asia/Kolkata`), and OAuth scopes.

- **Frontend Application**:
  - Created responsive single-page application `Index.html` featuring sidebar navigation, dashboard KPI cards, camera viewfinder, student directory, fee ledger, course master, and reports.
  - Built mobile-first stylesheet `css/styles.css` with responsive layout, camera guide frame, confidence badges, and modals.
  - Built printable stylesheet `css/print.css` for official NICT money receipts and student profile cards.
  - Created `js/app.js` with dual-mode API adapter supporting both native Apps Script execution and local testing.
  - Created `js/auth.js` managing session storage, login dialog, and role enforcement.
  - Created `js/dashboard.js` rendering Chart.js charts (course enrollment bar chart and fee status doughnut chart) and live KPI cards.
  - Created `js/scanner.js` enabling mobile camera viewfinder, file upload fallback, crop/rotate, and OCR verification modals.
  - Created `js/students.js` with multi-field search and 360-degree profile viewer with external registration editing.
  - Created `js/fees.js` with manual fee collection and receipt generation.
  - Created `js/courses.js` with Course Master management.
  - Created `js/reports.js` with dynamic reports and CSV downloading.

- **Testing & Local Tooling**:
  - Built Python mock server `mock_server/server.py` providing an in-memory/persistent 11-sheet database emulator and static web server on port 8080.
  - Created 21 automated unit and integration tests covering the fee engine, sequential ID generation, duplicate protection, OCR parsing, and end-to-end admission/payment lifecycle.
  - Documented deployment and architecture in `README.md` and `PROJECT_STATUS.md`.
