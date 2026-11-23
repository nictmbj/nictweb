/**
 * NICT STUDENT360 – Reports, Analytics & CSV Export
 * Nilachala Institute of Computer Technology (NICT)
 */

var Reports = {
  currentReportData: null,

  init: function() {
    this.bindEvents();
    // Default today's date in filter
    var dInput = document.getElementById("reportDateFilter");
    if (dInput) dInput.value = new Date().toISOString().substring(0, 10);
    var mInput = document.getElementById("reportMonthFilter");
    if (mInput) mInput.value = new Date().toISOString().substring(0, 7);
  },

  bindEvents: function() {
    var self = this;

    var btnGen = document.getElementById("btnGenerateReport");
    if (btnGen) {
      btnGen.addEventListener("click", function() {
        self.generate();
      });
    }

    var btnExport = document.getElementById("btnExportReportCSV");
    if (btnExport) {
      btnExport.addEventListener("click", function() {
        self.exportCSV();
      });
    }

    var btnPrint = document.getElementById("btnPrintReport");
    if (btnPrint) {
      btnPrint.addEventListener("click", function() {
        window.print();
      });
    }
  },

  generate: function() {
    var type = document.getElementById("reportTypeSelect").value;
    var filters = {
      date: document.getElementById("reportDateFilter").value,
      month: document.getElementById("reportMonthFilter").value,
      courseId: document.getElementById("reportCourseFilter").value
    };

    var btn = document.getElementById("btnGenerateReport");
    btn.disabled = true;
    btn.textContent = "Generating Report...";

    var self = this;
    App.callApi("generateReport", { reportType: type, filters: filters }, function(res) {
      btn.disabled = false;
      btn.textContent = "Generate Report";

      if (res && res.success && res.report) {
        self.currentReportData = res.report;
        self.renderTable(res.report);
      } else {
        App.showToast("Report generation failed: " + (res.message || "Unknown error"), "danger");
      }
    });
  },

  renderTable: function(report) {
    var titleEl = document.getElementById("reportTitleDisplay");
    var totalEl = document.getElementById("reportTotalCountDisplay");
    if (titleEl) titleEl.textContent = report.title;
    if (totalEl) totalEl.textContent = "Total Records: " + report.totalRows;

    var container = document.getElementById("reportTableContainer");
    if (!container) return;
    container.innerHTML = "";

    var rows = report.rows || [];
    if (rows.length === 0) {
      container.innerHTML = '<p style="text-align:center; color:#94a3b8; padding:30px;">No matching records found for the selected criteria.</p>';
      return;
    }

    var table = document.createElement("table");
    var thead = document.createElement("thead");
    var trHead = document.createElement("tr");

    var headers = Object.keys(rows[0]);
    headers.forEach(function(h) {
      var th = document.createElement("th");
      th.textContent = h;
      trHead.appendChild(th);
    });
    thead.appendChild(trHead);
    table.appendChild(thead);

    var tbody = document.createElement("tbody");
    rows.forEach(function(r) {
      var tr = document.createElement("tr");
      headers.forEach(function(h) {
        var td = document.createElement("td");
        var val = r[h];
        if (typeof val === "number") {
          td.textContent = (h.toLowerCase().indexOf("fee") !== -1 || h.toLowerCase().indexOf("paid") !== -1 || h.toLowerCase().indexOf("dues") !== -1 || h.toLowerCase().indexOf("amount") !== -1 || h.toLowerCase().indexOf("payable") !== -1)
            ? "₹" + val.toLocaleString("en-IN")
            : val;
        } else {
          td.textContent = val !== null && val !== undefined ? val : "";
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);

    document.getElementById("btnExportReportCSV").style.display = "inline-flex";
    document.getElementById("btnPrintReport").style.display = "inline-flex";
  },

  exportCSV: function() {
    if (!this.currentReportData || !this.currentReportData.rows) {
      App.showToast("No report data to export.", "warning");
      return;
    }

    var rows = this.currentReportData.rows;
    var headers = Object.keys(rows[0]);
    var csvLines = [];

    csvLines.push(headers.map(function(h) { return '"' + h.replace(/"/g, '""') + '"'; }).join(","));

    rows.forEach(function(r) {
      var line = headers.map(function(h) {
        var val = r[h];
        if (val === null || val === undefined) val = "";
        return '"' + String(val).replace(/"/g, '""') + '"';
      });
      csvLines.push(line.join(","));
    });

    var csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent(csvLines.join("\r\n"));
    var link = document.createElement("a");
    link.setAttribute("href", csvContent);
    var filename = "NICT_" + (this.currentReportData.reportType || "Report") + "_" + new Date().toISOString().substring(0, 10) + ".csv";
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};

window.addEventListener("DOMContentLoaded", function() {
  Reports.init();
});
