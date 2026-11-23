/**
 * NICT STUDENT360 – Authentication & Session Management
 * Nilachala Institute of Computer Technology (NICT)
 */

var Auth = {
  showLoginModal: function() {
    App.openModal("modalLogin");
    var form = document.getElementById("formLogin");
    if (form) {
      form.onsubmit = function(e) {
        e.preventDefault();
        var u = document.getElementById("loginUsername").value;
        var p = document.getElementById("loginPassword").value;
        Auth.login(u, p);
      };
    }
  },

  login: function(username, password) {
    var submitBtn = document.getElementById("btnLoginSubmit");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Verifying...";
    }

    App.callApi("login", { username: username, password: password }, function(res) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign In to NICT Student360";
      }

      if (res && res.success) {
        App.state.token = res.token;
        App.state.user = res.user;
        localStorage.setItem("nict_token", res.token);
        localStorage.setItem("nict_user", JSON.stringify(res.user));

        App.closeModal("modalLogin");
        App.updateUserUI();
        App.loadCoreData();
        App.navigateTo("dashboard");
        App.showToast("Welcome back, " + res.user.fullName + "!", "success");
      } else {
        App.showToast(res.message || "Invalid credentials. Try admin / admin@nict2026", "danger");
      }
    });
  },

  logout: function() {
    localStorage.removeItem("nict_token");
    localStorage.removeItem("nict_user");
    App.state.token = null;
    App.state.user = null;
    App.showToast("Signed out successfully.", "primary");
    Auth.showLoginModal();
  }
};
