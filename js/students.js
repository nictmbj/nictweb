/**
 * NICT STUDENT360 – Student Lifecycle, Directory & 360-degree Profile
 * Nilachala Institute of Computer Technology (NICT)
 */

var Students = {
  studentsCache: [],

  init: function() {
    this.bindEvents();
  },

  bindEvents: function() {
    var self = this;
    var searchInput = document.getElementById("studentSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", function() {
        self.search(this.value);
      });
    }

    var btnNewStudent = document.getElementById("btnOpenNewStudentModal");
    if (btnNewStudent) {
      btnNewStudent.addEventListener("click", function() {
        App.openModal("modalManualStudentAdmission");
      });
    }

    var formManual = document.getElementById("formManualAdmission");
    if (formManual) {
      formManual.addEventListener("submit", function(e) {
        e.preventDefault();
        self.submitManualAdmission();
      });
    }

    var btnSaveExtReg = document.getElementById("btnSaveExternalReg");
    if (btnSaveExtReg) {
      btnSaveExtReg.addEventListener("click", function() {
        self.saveExternalRegistrationNumber();
      });
    }

    var btnPrintProfile = document.getElementById("btnPrintStudentProfile");
    if (btnPrintProfile) {
      btnPrintProfile.addEventListener("click", function() {
        window.print();
      });
    }
  },

  populateCourseDropdowns: function(courses) {
    var dropdowns = [
      document.getElementById("manualCourseID"),
      document.getElementById("ocrCourseID"),
      document.getElementById("reportCourseFilter")
    ];

    dropdowns.forEach(function(select) {
      if (!select) return;
      var curVal = select.value;
      select.innerHTML = '<option value="">-- Select Course --</option>';
      courses.forEach(function(c) {
        var opt = document.createElement("option");
        opt.value = c.CourseID;
        opt.textContent = c.CourseName + " (₹" + Number(c.TotalFee).toLocaleString("en-IN") + ")";
        select.appendChild(opt);
      });
      if (curVal) select.value = curVal;
    });
  },

  populateBatchDropdowns: function(batches) {
    var dropdowns = [
      document.getElementById("manualBatchID"),
      document.getElementById("ocrBatchID")
    ];

    dropdowns.forEach(function(select) {
      if (!select) return;
      select.innerHTML = '<option value="">-- Select Batch / Timing --</option>';
      batches.forEach(function(b) {
        var opt = document.createElement("option");
        opt.value = b.BatchID;
        opt.textContent = b.BatchName;
        select.appendChild(opt);
      });
    });
  },

  loadDirectory: function() {
    var self = this;
    App.callApi("searchStudents", { query: "" }, function(res) {
      if (res && res.success) {
        self.studentsCache = res.students || [];
        self.renderTable(self.studentsCache);
      }
    });
  },

  search: function(query) {
    var q = String(query || "").trim().toLowerCase();
    if (!q) {
      this.renderTable(this.studentsCache);
      return;
    }

    var filtered = this.studentsCache.filter(function(s) {
      var haystack = [
        s.StudentName,
        s.NICTRegistrationNumber,
        s.ExternalRegistrationNumber,
        s.Mobile,
        s.StudentID,
        s.CourseName
      ].join(" ").toLowerCase();
      return haystack.indexOf(q) !== -1;
    });

    this.renderTable(filtered);
  },

  renderTable: function(students) {
    var tbody = document.getElementById("tbodyStudentsList");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!students || students.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#94a3b8; padding:30px;">No student records found.</td></tr>';
      return;
    }

    students.forEach(function(s) {
      var tr = document.createElement("tr");
      var extBadge = s.ExternalRegistrationNumber
        ? "<span class='badge badge-info'>" + s.ExternalRegistrationNumber + "</span>"
        : "<span style='color:#94a3b8; font-size:12px;'>None</span>";

      var statusBadge = s.StudentStatus === "Active"
        ? "<span class='badge badge-success'>Active</span>"
        : "<span class='badge badge-secondary'>" + s.StudentStatus + "</span>";

      tr.innerHTML =
        "<td><strong>" + (s.NICTRegistrationNumber || "Pending") + "</strong></td>" +
        "<td><div style='font-weight:600;'>" + s.StudentName + "</div><div style='font-size:11.5px; color:#64748b;'>" + (s.Email || "") + "</div></td>" +
        "<td>" + (s.CourseName || s.CourseID) + "</td>" +
        "<td>" + (s.Mobile || "N/A") + "</td>" +
        "<td>" + extBadge + "</td>" +
        "<td>" + statusBadge + "</td>" +
        "<td><button class='btn btn-outline btn-sm' onclick='Students.viewProfile(\"" + s.StudentID + "\")'>360° Profile</button></td>";

      tbody.appendChild(tr);
    });
  },

  viewProfile: function(studentId) {
    var self = this;
    App.callApi("getStudentProfile", { studentId: studentId }, function(res) {
      if (res && res.success && res.profile) {
        App.state.currentStudentProfile = res.profile;
        self.renderProfileModal(res.profile);
      } else {
        App.showToast("Could not load student profile: " + (res.message || "Unknown error"), "danger");
      }
    });
  },

  renderProfileModal: function(profile) {
    var s = profile.student;
    var a = profile.admission || {};
    var l = profile.ledger || {};
    var payments = profile.payments || [];

    // Header info
    document.getElementById("profileStudentName").textContent = s.StudentName;
    document.getElementById("profileNICTRegNo").textContent = s.NICTRegistrationNumber || "N/A";
    document.getElementById("profileStudentID").textContent = s.StudentID;
    document.getElementById("profileCourse").textContent = s.CourseName || s.CourseID;
    document.getElementById("profileMobile").textContent = s.Mobile || "N/A";
    document.getElementById("profileEmail").textContent = s.Email || "N/A";
    document.getElementById("profileFatherName").textContent = s.FatherName || "N/A";
    document.getElementById("profileMotherName").textContent = s.MotherName || "N/A";
    document.getElementById("profileDOB").textContent = s.DOB || "N/A";
    document.getElementById("profileGender").textContent = s.Gender || "N/A";
    document.getElementById("profileCategory").textContent = s.Category || "General";
    document.getElementById("profileQualification").textContent = s.Qualification || "N/A";
    document.getElementById("profileAddress").textContent = s.Address ? (s.Address + ", " + s.District + " – " + s.PIN) : "N/A";
    document.getElementById("profileAdmissionDate").textContent = s.AdmissionDate || "N/A";

    // External Registration
    var extInput = document.getElementById("profileExternalRegInput");
    if (extInput) {
      extInput.value = s.ExternalRegistrationNumber || "";
    }

    // Ledger Summary
    var totalPayable = parseFloat(l.TotalPayable || s.TotalCourseFee || 0);
    var totalPaid = parseFloat(l.TotalPaid || 0);
    var outstanding = parseFloat(l.OutstandingBalance || 0);

    document.getElementById("profileTotalPayable").textContent = "₹" + totalPayable.toLocaleString("en-IN");
    document.getElementById("profileTotalPaid").textContent = "₹" + totalPaid.toLocaleString("en-IN");
    document.getElementById("profileOutstanding").textContent = "₹" + outstanding.toLocaleString("en-IN");

    var statusEl = document.getElementById("profilePaymentStatus");
    if (statusEl) {
      var st = l.PaymentStatus || "Unpaid";
      var badgeClass = "badge-danger";
      if (st === "Fully Paid") badgeClass = "badge-success";
      else if (st === "Partially Paid") badgeClass = "badge-warning";
      statusEl.className = "badge " + badgeClass;
      statusEl.textContent = st;
    }

    // Payment History Table
    var pBody = document.getElementById("tbodyProfilePayments");
    if (pBody) {
      pBody.innerHTML = "";
      if (payments.length === 0) {
        pBody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#94a3b8; padding:15px;">No payments recorded yet.</td></tr>';
      } else {
        payments.forEach(function(p) {
          var tr = document.createElement("tr");
          tr.innerHTML =
            "<td>" + (p.ReceiptNumber || "RCP") + "</td>" +
            "<td>" + p.PaymentDate + "</td>" +
            "<td style='font-weight:600;'>₹" + Number(p.AmountPaid).toLocaleString("en-IN") + "</td>" +
            "<td>" + (p.PaymentMode || "Cash") + "</td>" +
            "<td><button class='btn btn-outline btn-sm' onclick='Fees.printReceipt(\"" + p.PaymentID + "\")'>Receipt</button></td>";
          pBody.appendChild(tr);
        });
      }
    }

    App.openModal("modalStudentProfile");
  },

  saveExternalRegistrationNumber: function() {
    var profile = App.state.currentStudentProfile;
    if (!profile || !profile.student) return;

    var newExtReg = document.getElementById("profileExternalRegInput").value.trim();
    var studentId = profile.student.StudentID;

    var btn = document.getElementById("btnSaveExternalReg");
    btn.disabled = true;
    btn.textContent = "Saving...";

    App.callApi("updateStudent", { studentId: studentId, updateData: { ExternalRegistrationNumber: newExtReg } }, function(res) {
      btn.disabled = false;
      btn.textContent = "Save External Reg No";

      if (res && res.success) {
        App.showToast("External Registration Number updated successfully.", "success");
        profile.student.ExternalRegistrationNumber = newExtReg;
        Students.loadDirectory();
      } else {
        App.showToast("Update failed: " + (res.message || "Unknown error"), "danger");
      }
    });
  },

  submitManualAdmission: function() {
    var studentData = {
      StudentName: document.getElementById("manualStudentName").value.trim(),
      FatherName: document.getElementById("manualFatherName").value.trim(),
      MotherName: document.getElementById("manualMotherName").value.trim(),
      DOB: document.getElementById("manualDOB").value,
      Gender: document.getElementById("manualGender").value,
      Mobile: document.getElementById("manualMobile").value.trim(),
      WhatsApp: document.getElementById("manualWhatsApp").value.trim(),
      Email: document.getElementById("manualEmail").value.trim(),
      Address: document.getElementById("manualAddress").value.trim(),
      District: document.getElementById("manualDistrict").value.trim(),
      PIN: document.getElementById("manualPIN").value.trim(),
      Category: document.getElementById("manualCategory").value,
      Qualification: document.getElementById("manualQualification").value.trim(),
      CourseID: document.getElementById("manualCourseID").value,
      BatchID: document.getElementById("manualBatchID").value,
      AdmissionDate: document.getElementById("manualAdmissionDate").value,
      ExternalRegistrationNumber: document.getElementById("manualExternalRegNo").value.trim(),
      Discount: parseFloat(document.getElementById("manualDiscount").value) || 0,
      InitialPayment: parseFloat(document.getElementById("manualInitialPayment").value) || 0,
      InitialPaymentMode: document.getElementById("manualPaymentMode").value
    };

    var btn = document.getElementById("btnSubmitManualAdmission");
    btn.disabled = true;
    btn.textContent = "Registering Student...";

    App.callApi("createStudent", { studentData: studentData }, function(res) {
      btn.disabled = false;
      btn.textContent = "Register Student";

      if (res && res.success) {
        App.closeModal("modalManualStudentAdmission");
        document.getElementById("formManualAdmission").reset();
        App.showToast(res.message, "success");
        Students.loadDirectory();
        Dashboard.loadMetrics();
      } else if (res && res.duplicate) {
        if (confirm("Duplicate Warning: " + res.message + "\nDo you wish to force register this student?")) {
          studentData.bypassDuplicateCheck = true;
          Students.submitManualAdmission();
        }
      } else {
        App.showToast("Admission failed: " + (res.message || "Unknown error"), "danger");
      }
    });
  }
};

window.addEventListener("DOMContentLoaded", function() {
  Students.init();
});
