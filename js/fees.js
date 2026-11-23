/**
 * NICT STUDENT360 – Fee Management, Payment Collection & Printable Receipts
 * Nilachala Institute of Computer Technology (NICT)
 */

var Fees = {
  init: function() {
    this.bindEvents();
  },

  bindEvents: function() {
    var self = this;

    var btnOpenCollect = document.getElementById("btnOpenCollectPaymentModal");
    if (btnOpenCollect) {
      btnOpenCollect.addEventListener("click", function() {
        self.openPaymentModal();
      });
    }

    var formPayment = document.getElementById("formManualPayment");
    if (formPayment) {
      formPayment.addEventListener("submit", function(e) {
        e.preventDefault();
        self.submitPayment();
      });
    }

    var btnPrintRcp = document.getElementById("btnPrintReceiptAction");
    if (btnPrintRcp) {
      btnPrintRcp.addEventListener("click", function() {
        window.print();
      });
    }
  },

  loadFeeLedger: function() {
    App.callApi("generateReport", { reportType: "OUTSTANDING_FEES" }, function(res) {
      var tbody = document.getElementById("tbodyFeeLedger");
      if (!tbody) return;
      tbody.innerHTML = "";

      if (!res || !res.report || !res.report.rows || res.report.rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#10b981; padding:25px;">No outstanding dues found! All students are paid up.</td></tr>';
        return;
      }

      res.report.rows.forEach(function(row) {
        var tr = document.createElement("tr");
        tr.innerHTML =
          "<td><strong>" + (row["Reg No"] || "N/A") + "</strong></td>" +
          "<td>" + row["Student Name"] + "</td>" +
          "<td>" + row["Course"] + "</td>" +
          "<td>₹" + Number(row["Total Payable"]).toLocaleString("en-IN") + "</td>" +
          "<td>₹" + Number(row["Total Paid"]).toLocaleString("en-IN") + "</td>" +
          "<td style='color:#ef4444; font-weight:700;'>₹" + Number(row["Outstanding Dues"]).toLocaleString("en-IN") + "</td>" +
          "<td><button class='btn btn-secondary btn-sm' onclick='Fees.openPaymentModal(\"" + (row["Reg No"] || "") + "\")'>Collect Fee</button></td>";
        tbody.appendChild(tr);
      });
    });
  },

  openPaymentModal: function(studentIdentifier) {
    var studentSelect = document.getElementById("paymentStudentID");
    if (studentSelect) {
      studentSelect.innerHTML = '<option value="">-- Select Student --</option>';
      Students.studentsCache.forEach(function(s) {
        var opt = document.createElement("option");
        opt.value = s.StudentID;
        opt.textContent = s.StudentName + " (" + (s.NICTRegistrationNumber || s.StudentID) + ") - " + (s.CourseName || s.CourseID);
        if (studentIdentifier && (s.StudentID === studentIdentifier || s.NICTRegistrationNumber === studentIdentifier)) {
          opt.selected = true;
        }
        studentSelect.appendChild(opt);
      });
    }

    document.getElementById("paymentDate").value = new Date().toISOString().substring(0, 10);
    document.getElementById("paymentAmount").value = "";
    document.getElementById("paymentReceiptNo").value = "";
    document.getElementById("paymentTxnRef").value = "";
    document.getElementById("paymentRemarks").value = "";

    App.openModal("modalCollectPayment");
  },

  submitPayment: function() {
    var studentId = document.getElementById("paymentStudentID").value;
    var amount = parseFloat(document.getElementById("paymentAmount").value);

    if (!studentId) {
      App.showToast("Please select a student.", "danger");
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      App.showToast("Amount Paid must be greater than zero.", "danger");
      return;
    }

    var paymentData = {
      StudentID: studentId,
      AmountPaid: amount,
      PaymentDate: document.getElementById("paymentDate").value,
      ReceiptNumber: document.getElementById("paymentReceiptNo").value.trim(),
      PaymentMode: document.getElementById("paymentMode").value,
      TransactionReference: document.getElementById("paymentTxnRef").value.trim(),
      Remarks: document.getElementById("paymentRemarks").value.trim()
    };

    var btn = document.getElementById("btnSubmitPayment");
    btn.disabled = true;
    btn.textContent = "Processing Payment...";

    var self = this;
    App.callApi("recordPayment", { paymentData: paymentData }, function(res) {
      btn.disabled = false;
      btn.textContent = "Record Payment & Print Receipt";

      if (res && res.success) {
        App.closeModal("modalCollectPayment");
        App.showToast(res.message, "success");
        Dashboard.loadMetrics();
        self.loadFeeLedger();

        // Prompt to print receipt
        if (res.payment && res.payment.PaymentID) {
          self.printReceipt(res.payment.PaymentID);
        }
      } else {
        App.showToast("Payment failed: " + (res.message || "Unknown error"), "danger");
      }
    });
  },

  printReceipt: function(paymentId) {
    App.callApi("getReceiptPrintData", { paymentId: paymentId }, function(res) {
      if (!res || !res.success || !res.data) {
        App.showToast("Could not load receipt data: " + (res.message || ""), "danger");
        return;
      }

      var d = res.data;
      var p = d.payment;
      var s = d.student || {};
      var c = d.course || {};
      var l = d.ledger || {};

      document.getElementById("printRcpNo").textContent = p.ReceiptNumber;
      document.getElementById("printRcpDate").textContent = p.PaymentDate;
      document.getElementById("printStudentName").textContent = s.StudentName || "N/A";
      document.getElementById("printNICTRegNo").textContent = s.NICTRegistrationNumber || "N/A";
      document.getElementById("printExtRegNo").textContent = s.ExternalRegistrationNumber || "None";
      document.getElementById("printCourseName").textContent = c.CourseName || s.CourseID;
      document.getElementById("printPaymentMode").textContent = p.PaymentMode;
      document.getElementById("printTxnRef").textContent = p.TransactionReference || "N/A";
      document.getElementById("printAmountPaid").textContent = "₹" + Number(p.AmountPaid).toLocaleString("en-IN");
      document.getElementById("printAmountInWords").textContent = d.amountInWords || "";

      document.getElementById("printLedgerPayable").textContent = "₹" + Number(l.TotalPayable || 0).toLocaleString("en-IN");
      document.getElementById("printLedgerPaid").textContent = "₹" + Number(l.TotalPaid || 0).toLocaleString("en-IN");
      document.getElementById("printLedgerOutstanding").textContent = "₹" + Number(l.OutstandingBalance || 0).toLocaleString("en-IN");

      App.openModal("modalPrintReceipt");
    });
  }
};

window.addEventListener("DOMContentLoaded", function() {
  Fees.init();
});
