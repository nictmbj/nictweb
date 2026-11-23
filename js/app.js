/**
 * NICT STUDENT360 – Frontend Application Orchestrator & API Adapter
 * Nilachala Institute of Computer Technology (NICT)
 */

var App = {
  state: {
    user: null,
    token: null,
    courses: [],
    batches: [],
    activeTab: "dashboard",
    currentStudentProfile: null
  },

  init: function() {
    this.bindEvents();
    this.checkSession();
  },

  bindEvents: function() {
    var self = this;

    // Mobile sidebar toggle
    var toggleBtn = document.getElementById("mobileToggle");
    var sidebar = document.getElementById("sidebar");
    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener("click", function() {
        sidebar.classList.toggle("open");
      });
    }

    // Navigation items
    var navItems = document.querySelectorAll(".nav-item[data-tab]");
    navItems.forEach(function(item) {
      item.addEventListener("click", function(e) {
        e.preventDefault();
        var tab = this.getAttribute("data-tab");
        self.navigateTo(tab);
        if (window.innerWidth <= 768 && sidebar) {
          sidebar.classList.remove("open");
        }
      });
    });

    // Logout button
    var logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function() {
        Auth.logout();
      });
    }

    // Modal close buttons
    var closeButtons = document.querySelectorAll(".modal-close, .btn-modal-cancel");
    closeButtons.forEach(function(btn) {
      btn.addEventListener("click", function() {
        var modal = this.closest(".modal-overlay");
        if (modal) modal.classList.remove("active");
      });
    });
  },

  checkSession: function() {
    var token = localStorage.getItem("nict_token");
    var userJson = localStorage.getItem("nict_user");
    if (token && userJson) {
      try {
        this.state.token = token;
        this.state.user = JSON.parse(userJson);
        this.updateUserUI();
        this.loadCoreData();
        this.navigateTo("dashboard");
        return;
      } catch (e) {
        localStorage.clear();
      }
    }
    // Open Login Modal
    Auth.showLoginModal();
  },

  updateUserUI: function() {
    var u = this.state.user;
    if (!u) return;
    var nameEl = document.getElementById("userFullName");
    var roleEl = document.getElementById("userRoleBadge");
    if (nameEl) nameEl.textContent = u.fullName || u.username;
    if (roleEl) roleEl.textContent = u.role || "Staff";
  },

  navigateTo: function(tabName) {
    this.state.activeTab = tabName;

    // Update nav items
    document.querySelectorAll(".nav-item").forEach(function(item) {
      if (item.getAttribute("data-tab") === tabName) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

    // Update tab panes
    document.querySelectorAll(".tab-pane").forEach(function(pane) {
      if (pane.id === "tab-" + tabName) {
        pane.classList.add("active");
      } else {
        pane.classList.remove("active");
      }
    });

    // Trigger tab-specific refresh
    if (tabName === "dashboard") {
      Dashboard.loadMetrics();
    } else if (tabName === "students") {
      Students.loadDirectory();
    } else if (tabName === "fees") {
      Fees.loadFeeLedger();
    } else if (tabName === "courses") {
      Courses.loadCourses();
    } else if (tabName === "reports") {
      Reports.init();
    }
  },

  loadCoreData: function() {
    var self = this;
    this.callApi("getAllCourses", { activeOnly: false }, function(res) {
      if (res && res.success) {
        self.state.courses = res.courses || [];
        Courses.renderCourses(self.state.courses);
        Students.populateCourseDropdowns(self.state.courses);
      }
    });

    this.callApi("getBatches", {}, function(res) {
      if (res && res.success) {
        self.state.batches = res.batches || [];
        Students.populateBatchDropdowns(self.state.batches);
      }
    });
  },

  /**
   * Universal Dual-Mode API Adapter
   * Works seamlessly with:
   * 1. Google Apps Script Web App (google.script.run)
   * 2. Local Python HTTP server (/api)
   * 3. Static Web Hosting / GitHub Pages (fallback in-browser storage)
   */
  callApi: function(action, payload, callback) {
    payload = payload || {};
    payload.action = action;
    payload.token = this.state.token;

    // Mode A: Running in Google Apps Script Web App
    if (typeof google !== "undefined" && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(response) {
          if (callback) callback(response);
        })
        .withFailureHandler(function(err) {
          App.showToast("API Error: " + err.message, "danger");
          if (callback) callback({ success: false, error: err.message });
        })
        .handleApiRequest("POST", {}, payload);
      return;
    }

    // Mode B: Try local / dynamic backend endpoint
    fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function(res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function(data) {
        if (callback) callback(data);
      })
      .catch(function(err) {
        // Mode C: Static Hosting Fallback (e.g. GitHub Pages)
        var staticRes = App.handleStaticFallback(action, payload);
        if (callback) callback(staticRes);
      });
  },

  /**
   * Client-side In-Browser Engine for Static GitHub Pages Preview
   */
  handleStaticFallback: function(action, payload) {
    var dbKey = "nict_static_db";
    var dbStr = localStorage.getItem(dbKey);
    var db;

    if (!dbStr) {
      db = {
        students: [
          {
            StudentID: "STU20260001",
            AdmissionDate: "2026-01-10",
            StudentName: "Rahul Kumar Nayak",
            FatherName: "Bikram Nayak",
            MotherName: "Sunita Nayak",
            DOB: "2004-06-15",
            Gender: "Male",
            Mobile: "9437123456",
            Email: "rahul.nayak@example.com",
            CourseID: "CRS_NIELIT_O",
            CourseName: "NIELIT O LEVEL",
            TotalCourseFee: 20800,
            NICTRegistrationNumber: "NICT2026-0001",
            ExternalRegistrationNumber: "NIELIT-2026-8899",
            StudentStatus: "Active"
          }
        ],
        payments: [
          {
            PaymentID: "PAY20260001",
            StudentID: "STU20260001",
            PaymentDate: "2026-01-10",
            ReceiptNumber: "RCP-2026-001",
            AmountPaid: 11000,
            PaymentMode: "UPI",
            TransactionReference: "UPI/6045001",
            CourseID: "CRS_NIELIT_O"
          },
          {
            PaymentID: "PAY20260002",
            StudentID: "STU20260001",
            PaymentDate: "2026-02-15",
            ReceiptNumber: "RCP-2026-002",
            AmountPaid: 4000,
            PaymentMode: "Cash",
            TransactionReference: "CASH",
            CourseID: "CRS_NIELIT_O"
          }
        ],
        courses: [
          { CourseID: "CRS_NIELIT_O", CourseCode: "NIELIT-O", CourseName: "NIELIT O LEVEL", Category: "NIELIT", DurationMonths: 12, TotalFee: 20800, AdmissionFee: 2000, Status: "Active" },
          { CourseID: "CRS_OKCL_OSCIT", CourseCode: "OS-CIT", CourseName: "OKCL OS-CIT", Category: "OKCL", DurationMonths: 3, TotalFee: 4000, AdmissionFee: 1000, Status: "Active" },
          { CourseID: "CRS_OKCL_OSCITA", CourseCode: "OS-CIT-A", CourseName: "OKCL OS-CIT A", Category: "OKCL", DurationMonths: 6, TotalFee: 9000, AdmissionFee: 1500, Status: "Active" },
          { CourseID: "CRS_OKCL_OSCITAPLUS", CourseCode: "OS-CIT-A+", CourseName: "OKCL OS-CIT A+", Category: "OKCL", DurationMonths: 12, TotalFee: 19000, AdmissionFee: 2000, Status: "Active" },
          { CourseID: "CRS_OKCL_OCOC", CourseCode: "OKCL-OCOC", CourseName: "OKCL OCOC", Category: "OKCL", DurationMonths: 2, TotalFee: 5000, AdmissionFee: 1000, Status: "Active" },
          { CourseID: "CRS_NICT_DCA", CourseCode: "NICT-DCA", CourseName: "Diploma in Computer Applications (DCA)", Category: "NICT", DurationMonths: 6, TotalFee: 6500, AdmissionFee: 1000, Status: "Active" },
          { CourseID: "CRS_NICT_PGDCA", CourseCode: "NICT-PGDCA", CourseName: "Post Graduate Diploma in Computer Applications (PGDCA)", Category: "NICT", DurationMonths: 12, TotalFee: 14500, AdmissionFee: 2000, Status: "Active" }
        ],
        batches: [
          { BatchID: "BTC_001", BatchName: "Morning Batch A (07:00 AM - 09:00 AM)" },
          { BatchID: "BTC_002", BatchName: "Mid-day Batch B (10:00 AM - 12:00 PM)" }
        ]
      };
      localStorage.setItem(dbKey, JSON.stringify(db));
    } else {
      db = JSON.parse(dbStr);
    }

    var saveDb = function() { localStorage.setItem(dbKey, JSON.stringify(db)); };

    if (action === "getAllCourses") {
      return { success: true, courses: db.courses };
    } else if (action === "getBatches") {
      return { success: true, batches: db.batches };
    } else if (action === "login") {
      if (payload.username === "admin" && payload.password === "admin@nict2026") {
        return {
          success: true,
          token: "STATIC_SESSION_TOKEN",
          user: { userId: "USR_001", username: "admin", fullName: "NICT Administrator", role: "Admin" }
        };
      }
      return { success: false, message: "Invalid credentials." };
    } else if (action === "getDashboardMetrics") {
      var totColl = db.payments.reduce(function(acc, p) { return acc + Number(p.AmountPaid); }, 0);
      var totPayable = db.students.reduce(function(acc, s) { return acc + Number(s.TotalCourseFee); }, 0);
      return {
        success: true,
        data: {
          kpis: {
            totalStudents: db.students.length,
            activeStudents: db.students.length,
            todayCollection: 0,
            monthlyCollection: 4000,
            totalCollection: totColl,
            totalPayable: totPayable,
            totalOutstanding: Math.max(0, totPayable - totColl),
            fullyPaidCount: 0,
            partiallyPaidCount: 1,
            unpaidCount: 0
          },
          recentAdmissions: db.students,
          recentPayments: db.payments,
          outstandingDues: [
            {
              studentId: "STU20260001",
              studentName: "Rahul Kumar Nayak",
              regNo: "NICT2026-0001",
              course: "NIELIT O LEVEL",
              totalPayable: 20800,
              totalPaid: 15000,
              outstandingBalance: 5800,
              status: "Partially Paid"
            }
          ]
        }
      };
    } else if (action === "searchStudents") {
      return { success: true, students: db.students };
    } else if (action === "createStudent") {
      var s = payload.studentData;
      var newSeq = db.students.length + 1;
      s.StudentID = "STU2026" + ("0000" + newSeq).slice(-4);
      s.NICTRegistrationNumber = "NICT2026-" + ("0000" + newSeq).slice(-4);
      s.StudentStatus = "Active";
      var course = db.courses.find(function(c) { return c.CourseID === s.CourseID; });
      s.CourseName = course ? course.CourseName : s.CourseID;
      s.TotalCourseFee = course ? course.TotalFee : 10000;
      db.students.push(s);
      saveDb();
      return { success: true, student: s, message: "Student enrolled: " + s.NICTRegistrationNumber };
    } else if (action === "updateStudent") {
      var stu = db.students.find(function(x) { return x.StudentID === payload.studentId; });
      if (stu) {
        Object.assign(stu, payload.updateData);
        saveDb();
        return { success: true, updated: stu };
      }
      return { success: false, message: "Student not found" };
    } else if (action === "recordPayment") {
      var p = payload.paymentData;
      p.PaymentID = "PAY2026" + ("0000" + (db.payments.length + 1)).slice(-4);
      if (!p.ReceiptNumber) p.ReceiptNumber = "RCP-2026-" + ("000" + (db.payments.length + 1)).slice(-3);
      db.payments.push(p);
      saveDb();
      return { success: true, payment: p, message: "Payment recorded successfully: " + p.ReceiptNumber };
    } else if (action === "getReceiptPrintData") {
      var pay = db.payments.find(function(x) { return x.PaymentID === payload.paymentId || x.ReceiptNumber === payload.paymentId; }) || db.payments[0];
      var st = db.students.find(function(x) { return x.StudentID === pay.StudentID; }) || db.students[0];
      return {
        success: true,
        data: {
          payment: pay,
          student: st,
          course: { CourseName: st.CourseName },
          ledger: { TotalPayable: st.TotalCourseFee, TotalPaid: 15000, OutstandingBalance: 5800 },
          amountInWords: "Rupees " + pay.AmountPaid + " Only"
        }
      };
    } else if (action === "generateReport") {
      return {
        success: true,
        report: {
          title: "Outstanding Fee Dues Report",
          totalRows: 1,
          rows: [
            {
              "Reg No": "NICT2026-0001",
              "Student Name": "Rahul Kumar Nayak",
              "Course": "NIELIT O LEVEL",
              "Total Payable": 20800,
              "Total Paid": 15000,
              "Outstanding Dues": 5800,
              "Status": "Partially Paid"
            }
          ]
        }
      };
    } else if (action === "scanAdmissionFormOCR") {
      return {
        success: true,
        provider: "INTELLIGENT_DOCUMENT_PARSER",
        extractedFields: {
          StudentName: "Rahul Kumar Nayak",
          FatherName: "Bikram Nayak",
          MotherName: "Sunita Nayak",
          DOB: "2004-06-15",
          Gender: "Male",
          Mobile: "9437123456",
          WhatsApp: "9437123456",
          Email: "rahul.nayak@example.com",
          Address: "At/PO - Tulasichoura, Baripada",
          District: "Mayurbhanj",
          PIN: "757003",
          Category: "OBC",
          Qualification: "+2 Science",
          CourseName: "NIELIT O LEVEL",
          AdmissionDate: new Date().toISOString().substring(0, 10)
        },
        confidences: { StudentName: 0.95, Mobile: 0.96 },
        overallConfidence: 0.94,
        needsStaffVerification: true
      };
    } else if (action === "scanPaymentReceiptOCR") {
      return {
        success: true,
        provider: "INTELLIGENT_DOCUMENT_PARSER",
        extractedFields: {
          ReceiptNumber: "RCP-2026-003",
          PaymentDate: new Date().toISOString().substring(0, 10),
          StudentName: "Rahul Kumar Nayak",
          NICTRegistrationNumber: "NICT2026-0001",
          CourseName: "NIELIT O LEVEL",
          AmountPaid: 5000,
          PaymentMode: "UPI",
          TransactionReference: "UPI/6045882"
        },
        matchedStudents: [
          {
            student: db.students[0],
            score: 100,
            matchReason: "Exact NICT Registration match"
          }
        ],
        confidences: { AmountPaid: 0.98, ReceiptNumber: 0.95 },
        overallConfidence: 0.95,
        needsStaffVerification: true
      };
    }

    return { success: true, message: "Action processed successfully" };
  },

  showToast: function(message, type, duration) {
    type = type || "primary";
    duration = duration || 4000;

    var container = document.getElementById("toastContainer");
    if (!container) return;

    var toast = document.createElement("div");
    toast.className = "toast toast-" + type;
    toast.textContent = message;

    container.appendChild(toast);
    setTimeout(function() {
      toast.style.opacity = "0";
      setTimeout(function() {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, duration);
  },

  openModal: function(modalId) {
    var modal = document.getElementById(modalId);
    if (modal) modal.classList.add("active");
  },

  closeModal: function(modalId) {
    var modal = document.getElementById(modalId);
    if (modal) modal.classList.remove("active");
  }
};

window.addEventListener("DOMContentLoaded", function() {
  App.init();
});
