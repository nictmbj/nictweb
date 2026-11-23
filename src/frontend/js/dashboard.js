/**
 * NICT STUDENT360 – Interactive Admin Dashboard & Analytics
 * Nilachala Institute of Computer Technology (NICT)
 */

var Dashboard = {
  charts: {},

  loadMetrics: function() {
    var self = this;
    App.callApi("getDashboardMetrics", {}, function(res) {
      if (res && res.success && res.data) {
        self.renderKPIs(res.data.kpis);
        self.renderCharts(res.data);
        self.renderRecentAdmissions(res.data.recentAdmissions);
        self.renderRecentPayments(res.data.recentPayments);
        self.renderOutstandingDues(res.data.outstandingDues);
      }
    });
  },

  renderKPIs: function(kpis) {
    if (!kpis) return;

    var formatCur = function(num) {
      return "₹" + Number(num || 0).toLocaleString("en-IN");
    };

    var setEl = function(id, val) {
      var el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setEl("kpiTotalStudents", kpis.totalStudents || 0);
    setEl("kpiActiveStudents", kpis.activeStudents || 0);
    setEl("kpiTodayCollection", formatCur(kpis.todayCollection));
    setEl("kpiMonthlyCollection", formatCur(kpis.monthlyCollection));
    setEl("kpiTotalCollection", formatCur(kpis.totalCollection));
    setEl("kpiTotalOutstanding", formatCur(kpis.totalOutstanding));
    setEl("kpiFullyPaid", kpis.fullyPaidCount || 0);
    setEl("kpiPartiallyPaid", kpis.partiallyPaidCount || 0);
    setEl("kpiUnpaid", kpis.unpaidCount || 0);
  },

  renderCharts: function(data) {
    if (typeof Chart === "undefined") return;

    // 1. Course Enrollment & Collection Chart
    var courseLabels = [];
    var courseStudentData = [];
    var courseFeeData = [];

    var cb = data.courseBreakdown || {};
    for (var cid in cb) {
      if (cb[cid].studentCount > 0 || cb[cid].totalFees > 0) {
        courseLabels.push(cb[cid].code || cb[cid].name);
        courseStudentData.push(cb[cid].studentCount);
        courseFeeData.push(cb[cid].collectedFees);
      }
    }

    var ctxCourse = document.getElementById("chartCourses");
    if (ctxCourse) {
      if (this.charts.course) this.charts.course.destroy();
      this.charts.course = new Chart(ctxCourse, {
        type: "bar",
        data: {
          labels: courseLabels.length ? courseLabels : ["No Enrollments"],
          datasets: [
            {
              label: "Enrolled Students",
              data: courseStudentData.length ? courseStudentData : [0],
              backgroundColor: "#2563eb",
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 } }
          }
        }
      });
    }

    // 2. Payment Status Doughnut Chart
    var ctxStatus = document.getElementById("chartStatus");
    if (ctxStatus) {
      if (this.charts.status) this.charts.status.destroy();
      var k = data.kpis || {};
      this.charts.status = new Chart(ctxStatus, {
        type: "doughnut",
        data: {
          labels: ["Fully Paid", "Partially Paid", "Unpaid"],
          datasets: [
            {
              data: [k.fullyPaidCount || 0, k.partiallyPaidCount || 0, k.unpaidCount || 0],
              backgroundColor: ["#10b981", "#f59e0b", "#ef4444"],
              borderWidth: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "bottom" }
          }
        }
      });
    }
  },

  renderRecentAdmissions: function(admissions) {
    var tbody = document.getElementById("tbodyRecentAdmissions");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!admissions || admissions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#94a3b8; padding:20px;">No admissions recorded yet.</td></tr>';
      return;
    }

    admissions.forEach(function(s) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + (s.NICTRegistrationNumber || "Pending") + "</strong></td>" +
        "<td>" + s.StudentName + "</td>" +
        "<td>" + (s.CourseName || s.CourseID) + "</td>" +
        "<td><button class='btn btn-outline btn-sm' onclick='Students.viewProfile(\"" + s.StudentID + "\")'>View</button></td>";
      tbody.appendChild(tr);
    });
  },

  renderRecentPayments: function(payments) {
    var tbody = document.getElementById("tbodyRecentPayments");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!payments || payments.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#94a3b8; padding:20px;">No payments recorded yet.</td></tr>';
      return;
    }

    payments.forEach(function(p) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + (p.ReceiptNumber || "RCP") + "</strong></td>" +
        "<td>₹" + Number(p.AmountPaid).toLocaleString("en-IN") + "</td>" +
        "<td><span class='badge badge-info'>" + (p.PaymentMode || "Cash") + "</span></td>" +
        "<td><button class='btn btn-outline btn-sm' onclick='Fees.printReceipt(\"" + p.PaymentID + "\")'>Receipt</button></td>";
      tbody.appendChild(tr);
    });
  },

  renderOutstandingDues: function(dues) {
    var tbody = document.getElementById("tbodyOutstandingDues");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!dues || dues.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#10b981; padding:20px;">✓ All student accounts are fully paid! No outstanding dues.</td></tr>';
      return;
    }

    dues.forEach(function(d) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + (d.regNo || "N/A") + "</strong></td>" +
        "<td>" + d.studentName + "</td>" +
        "<td>" + d.course + "</td>" +
        "<td>₹" + Number(d.totalPaid).toLocaleString("en-IN") + "</td>" +
        "<td style='color:#ef4444; font-weight:700;'>₹" + Number(d.outstandingBalance).toLocaleString("en-IN") + "</td>" +
        "<td><button class='btn btn-secondary btn-sm' onclick='Fees.openPaymentModal(\"" + d.studentId + "\")'>Collect</button></td>";
      tbody.appendChild(tr);
    });
  }
};
