/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 * Tulasichoura, Takatpur, Baripada, Mayurbhanj, Odisha – 757003
 *
 * Config.gs - Application Configuration and Constants
 */

var CONFIG = {
  INSTITUTE: {
    NAME: "Nilachala Institute of Computer Technology (NICT)",
    SHORT_NAME: "NICT",
    TAGLINE: "AI-Powered Student Admission, Fee Collection and Management System",
    ADDRESS: "Tulasichoura, Takatpur, Baripada, Mayurbhanj, Odisha",
    PIN: "757003",
    EMAIL: "nict.baripada@gmail.com",
    PHONE: "+91 94370 00000",
    WEBSITE: "www.nictbaripada.org",
    REG_CODE_PREFIX: "NICT",
    RECEIPT_PREFIX: "RCP"
  },

  SHEETS: {
    STUDENTS: "Students",
    COURSES: "Courses",
    ADMISSIONS: "Admissions",
    PAYMENTS: "Payments",
    FEE_LEDGER: "FeeLedger",
    BATCHES: "Batches",
    USERS: "Users",
    DOCUMENTS: "Documents",
    NOTIFICATIONS: "Notifications",
    SETTINGS: "Settings",
    AUDIT_LOGS: "AuditLogs"
  },

  DRIVE_FOLDERS: {
    ROOT: "NICT STUDENT RECORDS",
    SUBFOLDERS: [
      "Admissions",
      "Student Photographs",
      "Admission Forms",
      "Payment Receipts",
      "Certificates",
      "Reports"
    ]
  },

  PAYMENT_STATUS: {
    UNPAID: "Unpaid",
    PARTIALLY_PAID: "Partially Paid",
    FULLY_PAID: "Fully Paid",
    OVERPAID: "Overpaid",
    REFUND_PENDING: "Refund Pending"
  },

  PAYMENT_MODES: ["Cash", "UPI", "Bank Transfer", "POS / Card", "Cheque", "Draft"],

  CATEGORIES: ["General", "OBC", "SEBC", "SC", "ST", "Minority", "EWS"],

  DEFAULT_COURSES: [
    {
      CourseID: "CRS_NIELIT_O",
      CourseCode: "NIELIT-O",
      CourseName: "NIELIT O LEVEL",
      Category: "NIELIT",
      DurationMonths: 12,
      TotalFee: 20800,
      AdmissionFee: 2000,
      InstallmentAllowed: true,
      Eligibility: "10+2 or ITI Certificate or Diploma",
      Status: "Active"
    },
    {
      CourseID: "CRS_OKCL_OSCIT",
      CourseCode: "OS-CIT",
      CourseName: "OKCL OS-CIT",
      Category: "OKCL",
      DurationMonths: 3,
      TotalFee: 4000,
      AdmissionFee: 1000,
      InstallmentAllowed: true,
      Eligibility: "10th Standard / Matriculation",
      Status: "Active"
    },
    {
      CourseID: "CRS_OKCL_OSCITA",
      CourseCode: "OS-CIT-A",
      CourseName: "OKCL OS-CIT A",
      Category: "OKCL",
      DurationMonths: 6,
      TotalFee: 9000,
      AdmissionFee: 1500,
      InstallmentAllowed: true,
      Eligibility: "10th Standard / Matriculation",
      Status: "Active"
    },
    {
      CourseID: "CRS_OKCL_OSCITAPLUS",
      CourseCode: "OS-CIT-A+",
      CourseName: "OKCL OS-CIT A+",
      Category: "OKCL",
      DurationMonths: 12,
      TotalFee: 19000,
      AdmissionFee: 2000,
      InstallmentAllowed: true,
      Eligibility: "10+2 or equivalent",
      Status: "Active"
    },
    {
      CourseID: "CRS_OKCL_OCOC",
      CourseCode: "OKCL-OCOC",
      CourseName: "OKCL OCOC",
      Category: "OKCL",
      DurationMonths: 2,
      TotalFee: 5000,
      AdmissionFee: 1000,
      InstallmentAllowed: false,
      Eligibility: "Basic Computer Knowledge",
      Status: "Active"
    },
    {
      CourseID: "CRS_NICT_DCA",
      CourseCode: "NICT-DCA",
      CourseName: "Diploma in Computer Applications (DCA)",
      Category: "NICT",
      DurationMonths: 6,
      TotalFee: 6500,
      AdmissionFee: 1000,
      InstallmentAllowed: true,
      Eligibility: "10th / Matriculation",
      Status: "Active"
    },
    {
      CourseID: "CRS_NICT_PGDCA",
      CourseCode: "NICT-PGDCA",
      CourseName: "Post Graduate Diploma in Computer Applications (PGDCA)",
      Category: "NICT",
      DurationMonths: 12,
      TotalFee: 14500,
      AdmissionFee: 2000,
      InstallmentAllowed: true,
      Eligibility: "Graduation in any discipline",
      Status: "Active"
    },
    {
      CourseID: "CRS_NICT_DPCS",
      CourseCode: "NICT-DPCS",
      CourseName: "Diploma in Professional Computer Software (DPCS)",
      Category: "NICT",
      DurationMonths: 6,
      TotalFee: 7500,
      AdmissionFee: 1500,
      InstallmentAllowed: true,
      Eligibility: "10+2 / Intermediate",
      Status: "Active"
    },
    {
      CourseID: "CRS_NICT_DCOP",
      CourseCode: "NICT-DCOP",
      CourseName: "Diploma in Computer Office Publishing (DCOP)",
      Category: "NICT",
      DurationMonths: 6,
      TotalFee: 6000,
      AdmissionFee: 1000,
      InstallmentAllowed: true,
      Eligibility: "10th / Matriculation",
      Status: "Active"
    }
  ],

  OCR: {
    PROVIDER: "GEMINI_VISION", // "GEMINI_VISION" | "GOOGLE_CLOUD_VISION" | "SIMULATION"
    CONFIDENCE_THRESHOLD: 0.70
  }
};
