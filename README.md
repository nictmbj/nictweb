# NICT STUDENT360 – AI-Powered Student Admission and Fee Management System

**Nilachala Institute of Computer Technology (NICT)**  
Tulasichoura, Takatpur, Baripada, Mayurbhanj, Odisha – 757003.  

---

## 1. System Overview

**NICT STUDENT360** is a modern, mobile-first, full-stack student lifecycle, admission, and fee management platform engineered specifically for **Nilachala Institute of Computer Technology (NICT)**. 

The application enables institute staff to:
- Scan physical student admission forms using mobile phone cameras, extracting all personal and academic details via OCR/AI.
- Scan fee payment receipts/challans, auto-matching students from the database and validating transactions.
- Prevent duplicate registrations, duplicate receipt numbers, and duplicate transaction references.
- Maintain a server-side **Fee Ledger** that atomically recalculates `TotalPayable`, `TotalPaid`, and `OutstandingBalance` on every transaction.
- Update external registration numbers (**NIELIT Registration Number** for O Level, **OKCL Learner Code** for OS-CIT) post-admission without altering the internal NICT Student ID.
- Monitor admissions and financial collections through an interactive **Admin Dashboard** powered by Chart.js.
- Print official institute payment receipts with watermarks and amounts in Indian words.
- Export financial and enrollment reports to Excel-compatible CSV.

---

## 2. Technology Architecture

| Component | Technology | Description |
|---|---|---|
| **Backend Runtime** | Google Apps Script (V8 Engine) | Serverless execution with built-in concurrency locking (`LockService`) |
| **Database** | Google Sheets | 11 relational sheets acting as the primary structured database |
| **Document Storage** | Google Drive | Central repository (`NICT STUDENT RECORDS/`) with automated student folders |
| **Frontend UI** | HTML5, CSS3, JavaScript (ES6) | Responsive Single Page Application (SPA) optimized for phones, tablets & desktop |
| **Data Analytics** | Chart.js 4.4 | Real-time interactive charts for course enrollment & fee trends |
| **AI / OCR Layer** | Google Cloud Vision / Gemini Vision API | Structured document extraction with field-level confidence scoring & verification |
| **Automation** | Apps Script Time-Driven Triggers | Daily financial summaries (8 PM) and weekly automated database backups (Sunday 11 PM) |

---

## 3. Database Schema (11 Google Sheets)

When initialized, the system automatically creates the following 11 sheets formatted with navy blue headers (`#1a365d`), white bold text, and frozen top rows:

1. **`Students`**:
   `StudentID`, `AdmissionDate`, `StudentName`, `FatherName`, `MotherName`, `DOB`, `Gender`, `Mobile`, `WhatsApp`, `Email`, `Address`, `District`, `PIN`, `Category`, `Qualification`, `CourseID`, `BatchID`, `TotalCourseFee`, `NICTRegistrationNumber`, `ExternalRegistrationNumber`, `StudentStatus`, `PhotoURL`, `DocumentFolderURL`, `CreatedAt`, `UpdatedAt`
2. **`Courses`**:
   `CourseID`, `CourseCode`, `CourseName`, `Category`, `DurationMonths`, `TotalFee`, `AdmissionFee`, `InstallmentAllowed`, `Eligibility`, `Status`, `CreatedAt`, `UpdatedAt`
3. **`Admissions`**:
   `AdmissionID`, `StudentID`, `AdmissionDate`, `CourseID`, `BatchID`, `CourseFee`, `AdmissionFee`, `Discount`, `NetPayable`, `InitialPayment`, `ReceiptNumber`, `AdmissionFormURL`, `PaymentReceiptURL`, `CreatedAt`
4. **`Payments`**:
   `PaymentID`, `StudentID`, `PaymentDate`, `ReceiptNumber`, `AmountPaid`, `PaymentMode`, `TransactionReference`, `CourseID`, `Remarks`, `ReceiptImageURL`, `OCRConfidence`, `VerifiedBy`, `CreatedAt`
5. **`FeeLedger`**:
   `LedgerID`, `StudentID`, `CourseID`, `TotalPayable`, `TotalPaid`, `OutstandingBalance`, `LastPaymentDate`, `PaymentStatus`, `UpdatedAt`
6. **`Batches`**:
   `BatchID`, `BatchName`, `CourseID`, `StartDate`, `EndDate`, `Timing`, `MaxStudents`, `CurrentStudents`, `Status`, `CreatedAt`
7. **`Users`**:
   `UserID`, `Username`, `PasswordHash`, `Salt`, `FullName`, `Email`, `Role`, `Status`, `LastLogin`, `CreatedAt`
8. **`Documents`**:
   `DocumentID`, `StudentID`, `DocumentType`, `DocumentName`, `FileURL`, `FileID`, `UploadedBy`, `UploadedAt`
9. **`Notifications`**:
   `NotificationID`, `RecipientType`, `RecipientID`, `Title`, `Message`, `Channel`, `Status`, `SentAt`
10. **`Settings`**:
    `SettingKey`, `SettingValue`, `Description`, `Category`, `UpdatedAt`
11. **`AuditLogs`**:
    `LogID`, `Timestamp`, `UserID`, `Username`, `Action`, `EntityType`, `EntityID`, `Details`, `Status`

---

## 4. Central Course Master

The system comes pre-initialized with the official courses:

| Course Name | Category | Duration | Total Fee | Admission Fee | Eligibility |
|---|---|---|---|---|---|
| **NIELIT O LEVEL** | NIELIT | 12 Months | **₹20,800** | ₹2,000 | 10+2 / ITI / Diploma |
| **OKCL OS-CIT** | OKCL | 3 Months | **₹4,000** | ₹1,000 | 10th / Matriculation |
| **OKCL OS-CIT A** | OKCL | 6 Months | **₹9,000** | ₹1,500 | 10th / Matriculation |
| **OKCL OS-CIT A+** | OKCL | 12 Months | **₹19,000** | ₹2,000 | 10+2 or equivalent |
| **OKCL OCOC** | OKCL | 2 Months | **₹5,000** | ₹1,000 | Basic Computer Knowledge |
| **NICT DCA** | NICT | 6 Months | **₹6,500** | ₹1,000 | 10th / Matriculation |
| **NICT PGDCA** | NICT | 12 Months | **₹14,500** | ₹2,000 | Graduation in any discipline |
| **NICT DPCS** | NICT | 6 Months | **₹7,500** | ₹1,500 | 10+2 / Intermediate |
| **NICT DCOP** | NICT | 6 Months | **₹6,000** | ₹1,000 | 10th / Matriculation |

*Fees are never hardcoded in the application. Administrators can adjust any fee, duration, or eligibility via the Course Master interface.*

---

## 5. Google Drive Document Hierarchy

The `setupDriveFolders()` function creates the following folder hierarchy:

```
Google Drive
└── NICT STUDENT RECORDS/
    ├── Admissions/
    │   └── STU20260001 - Rahul Nayak (NICT2026-0001)/
    ├── Student Photographs/
    ├── Admission Forms/
    ├── Payment Receipts/
    ├── Certificates/
    └── Reports/
```

---

## 6. Installation & Deployment Guide

### Option A: Deploy to Google Apps Script (Cloud Production)

1. Open [Google Apps Script](https://script.google.com/) and click **New Project**.
2. Rename project to **NICT Student360**.
3. Create the script files (`.gs`) from `src/backend/`:
   - `Config.gs`
   - `Database.gs`
   - `Auth.gs`
   - `Courses.gs`
   - `Students.gs`
   - `Fees.gs`
   - `OCRService.gs`
   - `DriveService.gs`
   - `Reports.gs`
   - `Audit.gs`
   - `Automation.gs`
   - `Code.gs`
4. Create the HTML file `Index.html` from `src/frontend/Index.html`.
5. Under **Project Settings**, replace `appsscript.json` with `src/appsscript.json`.
6. Run the `setupDatabase()` function once from the editor to generate the Google Spreadsheet database.
7. Run `setupDriveFolders()` to generate the Google Drive archive.
8. Click **Deploy > New Deployment**:
   - Select type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone** (or restricted to domain)
9. Copy the deployed Web App URL and open it on any desktop or mobile browser.

### Option B: Local Testing & Development Mode (Python)

To run and preview the application locally:

1. Open PowerShell / Terminal in the project directory:
   ```powershell
   cd "c:\Users\NICT Server\Downloads\nict"
   ```
2. Start the local server:
   ```powershell
   python mock_server/server.py
   ```
3. Open your browser and navigate to:
   ```
   http://localhost:8080
   ```
4. Sign in with the default Administrator credentials:
   - **Username**: `admin`
   - **Password**: `admin@nict2026`

---

## 7. Running the Automated Test Suite

A comprehensive test suite of 21 unit and integration tests is included:

```powershell
python tests/run_all_tests.py
```

### Verified Test Cases:
- **`test_fee_engine.py`**:
  - Net Payable calculation (`Total Course Fee - Discount`)
  - Installment summation and outstanding balances
  - Prompt's exact example: NIELIT O Level fee ₹20,800 with 1st payment of ₹11,000 and 2nd payment of ₹4,000 yields Total Paid ₹15,000, Outstanding ₹5,800, and Status `Partially Paid`
  - Unpaid, Fully Paid, and Overpaid status transitions
  - Exclusion of unverified payments
- **`test_duplicate_prevention.py`**:
  - Duplicate receipt number rejection
  - Duplicate transaction reference rejection
  - Duplicate student mobile & email rejection
- **`test_id_generator.py`**:
  - Sequential `NICT2026-0001`, `NICT2026-0002` generation
  - 4-digit zero-padding
- **`test_ocr_parser.py`**:
  - Low confidence field inspection flagging (< 0.70 threshold)
  - Student auto-matching scoring (NICT Reg No = 100%, External Reg No = 95%, Mobile = 90%, Name = 75%)
- **`test_integration_flow.py`**:
  - Complete end-to-end lifecycle verification

---

## 8. Security & Data Integrity

- **Password Security**: Passwords are never stored in plain text. Uses SHA-256 with unique cryptographic salts.
- **Concurrency Locks**: High-priority transactions (sequential registration number generation and payment recording) use `LockService.getScriptLock()` to prevent race conditions during simultaneous mobile submissions.
- **Audit Logging**: Every login, admission, fee transaction, and course modification is permanently recorded in the `AuditLogs` sheet.
- **API Key Protection**: AI and OCR API keys remain strictly in Google Apps Script `ScriptProperties` or the server-side `Settings` sheet. They are never sent to the client browser.
- **Staff Verification Rule**: Uncertain OCR results are flagged visually and must be confirmed by human staff before saving.
>>>>>>> 82fd96a (feat: initial commit for NICT STUDENT360 – AI-Powered Student Admission and Fee Management System)
