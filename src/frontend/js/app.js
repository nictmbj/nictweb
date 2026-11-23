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
   * Works seamlessly with Google Apps Script (google.script.run)
   * OR local/standalone web server (/api)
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

    // Mode B: Running via local HTTP mock server
    fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function(res) { return res.json(); })
      .then(function(data) {
        if (callback) callback(data);
      })
      .catch(function(err) {
        App.showToast("Network Error: " + err.message, "danger");
        if (callback) callback({ success: false, error: err.message });
      });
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
