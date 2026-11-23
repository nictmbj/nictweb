/**
 * NICT STUDENT360 – Course Master Management
 * Nilachala Institute of Computer Technology (NICT)
 */

var Courses = {
  init: function() {
    this.bindEvents();
  },

  bindEvents: function() {
    var self = this;

    var btnAddCourse = document.getElementById("btnOpenAddCourseModal");
    if (btnAddCourse) {
      btnAddCourse.addEventListener("click", function() {
        document.getElementById("formCourse").reset();
        document.getElementById("courseModalTitle").textContent = "Add New Course";
        document.getElementById("courseEditId").value = "";
        App.openModal("modalCourseForm");
      });
    }

    var formCourse = document.getElementById("formCourse");
    if (formCourse) {
      formCourse.addEventListener("submit", function(e) {
        e.preventDefault();
        self.submitCourse();
      });
    }
  },

  loadCourses: function() {
    var self = this;
    App.callApi("getAllCourses", { activeOnly: false }, function(res) {
      if (res && res.success) {
        App.state.courses = res.courses || [];
        self.renderCourses(App.state.courses);
        Students.populateCourseDropdowns(App.state.courses);
      }
    });
  },

  renderCourses: function(courses) {
    var tbody = document.getElementById("tbodyCoursesList");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!courses || courses.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#94a3b8; padding:25px;">No courses defined.</td></tr>';
      return;
    }

    courses.forEach(function(c) {
      var tr = document.createElement("tr");
      var catBadge = c.Category === "NIELIT"
        ? "<span class='badge badge-primary'>NIELIT</span>"
        : (c.Category === "OKCL" ? "<span class='badge badge-info'>OKCL</span>" : "<span class='badge badge-secondary'>NICT</span>");

      tr.innerHTML =
        "<td><strong>" + c.CourseCode + "</strong></td>" +
        "<td>" + c.CourseName + "</td>" +
        "<td>" + catBadge + "</td>" +
        "<td>" + c.DurationMonths + " Months</td>" +
        "<td style='font-weight:700;'>₹" + Number(c.TotalFee).toLocaleString("en-IN") + "</td>" +
        "<td><span class='badge " + (c.Status === "Active" ? "badge-success" : "badge-secondary") + "'>" + c.Status + "</span></td>" +
        "<td><button class='btn btn-outline btn-sm' onclick='Courses.editCourse(\"" + c.CourseID + "\")'>Configure</button></td>";

      tbody.appendChild(tr);
    });
  },

  editCourse: function(courseId) {
    var course = App.state.courses.find(function(c) { return c.CourseID === courseId; });
    if (!course) return;

    document.getElementById("courseModalTitle").textContent = "Configure Course: " + course.CourseCode;
    document.getElementById("courseEditId").value = course.CourseID;
    document.getElementById("courseCode").value = course.CourseCode;
    document.getElementById("courseName").value = course.CourseName;
    document.getElementById("courseCategory").value = course.Category;
    document.getElementById("courseDuration").value = course.DurationMonths;
    document.getElementById("courseTotalFee").value = course.TotalFee;
    document.getElementById("courseAdmissionFee").value = course.AdmissionFee || 0;
    document.getElementById("courseEligibility").value = course.Eligibility || "";
    document.getElementById("courseStatus").value = course.Status;

    App.openModal("modalCourseForm");
  },

  submitCourse: function() {
    var editId = document.getElementById("courseEditId").value;
    var courseData = {
      CourseCode: document.getElementById("courseCode").value.trim().toUpperCase(),
      CourseName: document.getElementById("courseName").value.trim(),
      Category: document.getElementById("courseCategory").value,
      DurationMonths: parseInt(document.getElementById("courseDuration").value, 10),
      TotalFee: parseFloat(document.getElementById("courseTotalFee").value),
      AdmissionFee: parseFloat(document.getElementById("courseAdmissionFee").value) || 0,
      Eligibility: document.getElementById("courseEligibility").value.trim(),
      Status: document.getElementById("courseStatus").value
    };

    var btn = document.getElementById("btnSubmitCourse");
    btn.disabled = true;
    btn.textContent = "Saving Course...";

    var self = this;
    var action = editId ? "updateCourse" : "addCourse";
    var payload = editId ? { courseId: editId, courseData: courseData } : { courseData: courseData };

    App.callApi(action, payload, function(res) {
      btn.disabled = false;
      btn.textContent = "Save Course";

      if (res && res.success) {
        App.closeModal("modalCourseForm");
        App.showToast("Course configuration saved successfully.", "success");
        self.loadCourses();
      } else {
        App.showToast("Failed to save course: " + (res.message || res.error || "Unknown error"), "danger");
      }
    });
  }
};

window.addEventListener("DOMContentLoaded", function() {
  Courses.init();
});
