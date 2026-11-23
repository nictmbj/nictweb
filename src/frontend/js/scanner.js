/**
 * NICT STUDENT360 – AI/OCR Scanner & Camera Integration
 * Nilachala Institute of Computer Technology (NICT)
 */

var Scanner = {
  stream: null,
  capturedBase64: null,
  activeScanType: "ADMISSION", // "ADMISSION" | "RECEIPT"
  rotationDegree: 0,

  init: function() {
    this.bindEvents();
  },

  bindEvents: function() {
    var self = this;

    // Camera action buttons
    var btnStartCam = document.getElementById("btnStartCamera");
    if (btnStartCam) {
      btnStartCam.addEventListener("click", function() { self.startCamera(); });
    }

    var btnCapture = document.getElementById("btnCaptureSnapshot");
    if (btnCapture) {
      btnCapture.addEventListener("click", function() { self.captureSnapshot(); });
    }

    var btnRetake = document.getElementById("btnRetakeSnapshot");
    if (btnRetake) {
      btnRetake.addEventListener("click", function() { self.retake(); });
    }

    var btnRotate = document.getElementById("btnRotateSnapshot");
    if (btnRotate) {
      btnRotate.addEventListener("click", function() { self.rotateImage(); });
    }

    // File input fallback
    var fileInput = document.getElementById("fileUploadFallback");
    if (fileInput) {
      fileInput.addEventListener("change", function(e) {
        if (e.target.files && e.target.files[0]) {
          self.handleFileUpload(e.target.files[0]);
        }
      });
    }

    // Scan Process Button
    var btnProcessOCR = document.getElementById("btnProcessOCR");
    if (btnProcessOCR) {
      btnProcessOCR.addEventListener("click", function() {
        self.triggerOCR();
      });
    }

    // Scan type radio toggle
    var scanTypeRadios = document.querySelectorAll("input[name='scanTargetType']");
    scanTypeRadios.forEach(function(radio) {
      radio.addEventListener("change", function() {
        self.activeScanType = this.value;
        var guide = document.getElementById("scannerGuideText");
        if (guide) {
          guide.textContent = self.activeScanType === "ADMISSION"
            ? "Align NICT Admission Form inside guide"
            : "Align Payment Receipt / Challan inside guide";
        }
      });
    });
  },

  startCamera: function() {
    var self = this;
    var video = document.getElementById("cameraVideo");
    var canvas = document.getElementById("snapshotCanvas");
    if (!video) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      App.showToast("Camera access is not supported on this browser. Please use file upload.", "warning");
      return;
    }

    // Prefer environment/back camera for mobile document scanning
    var constraints = {
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      }
    };

    navigator.mediaDevices.getUserMedia(constraints)
      .then(function(stream) {
        self.stream = stream;
        video.srcObject = stream;
        video.style.display = "block";
        if (canvas) canvas.style.display = "none";
        video.play();

        document.getElementById("btnCaptureSnapshot").style.display = "inline-flex";
        document.getElementById("btnStartCamera").style.display = "none";
        document.getElementById("btnRetakeSnapshot").style.display = "none";
        document.getElementById("btnProcessOCR").style.display = "none";
      })
      .catch(function(err) {
        App.showToast("Camera error: " + err.message + ". Falling back to file upload.", "danger");
      });
  },

  stopCamera: function() {
    if (this.stream) {
      this.stream.getTracks().forEach(function(track) { track.stop(); });
      this.stream = null;
    }
  },

  captureSnapshot: function() {
    var video = document.getElementById("cameraVideo");
    var canvas = document.getElementById("snapshotCanvas");
    if (!video || !canvas) return;

    var w = video.videoWidth || 800;
    var h = video.videoHeight || 600;

    canvas.width = w;
    canvas.height = h;

    var ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, w, h);

    this.stopCamera();
    video.style.display = "none";
    canvas.style.display = "block";

    this.capturedBase64 = canvas.toDataURL("image/jpeg", 0.85);

    document.getElementById("btnCaptureSnapshot").style.display = "none";
    document.getElementById("btnRetakeSnapshot").style.display = "inline-flex";
    document.getElementById("btnRotateSnapshot").style.display = "inline-flex";
    document.getElementById("btnProcessOCR").style.display = "inline-flex";
  },

  retake: function() {
    this.capturedBase64 = null;
    this.rotationDegree = 0;
    this.startCamera();
  },

  rotateImage: function() {
    if (!this.capturedBase64) return;
    this.rotationDegree = (this.rotationDegree + 90) % 360;

    var canvas = document.getElementById("snapshotCanvas");
    var img = new Image();
    var self = this;

    img.onload = function() {
      var w = img.width;
      var h = img.height;

      if (self.rotationDegree === 90 || self.rotationDegree === 270) {
        canvas.width = h;
        canvas.height = w;
      } else {
        canvas.width = w;
        canvas.height = h;
      }

      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((self.rotationDegree * Math.PI) / 180);
      ctx.drawImage(img, -w / 2, -h / 2);
      ctx.restore();

      self.capturedBase64 = canvas.toDataURL("image/jpeg", 0.85);
    };
    img.src = this.capturedBase64;
  },

  handleFileUpload: function(file) {
    var self = this;
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.getElementById("snapshotCanvas");
        var video = document.getElementById("cameraVideo");
        if (video) video.style.display = "none";
        self.stopCamera();

        // Compress / resize to max 1280px dimension
        var maxDim = 1280;
        var w = img.width;
        var h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }

        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        canvas.style.display = "block";

        self.capturedBase64 = canvas.toDataURL("image/jpeg", 0.85);

        document.getElementById("btnCaptureSnapshot").style.display = "none";
        document.getElementById("btnStartCamera").style.display = "none";
        document.getElementById("btnRetakeSnapshot").style.display = "inline-flex";
        document.getElementById("btnRotateSnapshot").style.display = "inline-flex";
        document.getElementById("btnProcessOCR").style.display = "inline-flex";
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  },

  triggerOCR: function() {
    if (!this.capturedBase64) {
      App.showToast("Please capture or upload an image first.", "warning");
      return;
    }

    var btn = document.getElementById("btnProcessOCR");
    btn.disabled = true;
    btn.textContent = "Processing OCR & AI Extraction...";

    var self = this;

    if (this.activeScanType === "ADMISSION") {
      App.callApi("scanAdmissionFormOCR", { base64Image: this.capturedBase64 }, function(res) {
        btn.disabled = false;
        btn.textContent = "Extract Details using AI/OCR";
        if (res && res.success) {
          self.openAdmissionVerificationModal(res.extractedFields, res.confidences);
        } else {
          App.showToast("OCR extraction failed: " + (res.message || "Unknown error"), "danger");
        }
      });
    } else {
      App.callApi("scanPaymentReceiptOCR", { base64Image: this.capturedBase64 }, function(res) {
        btn.disabled = false;
        btn.textContent = "Extract Details using AI/OCR";
        if (res && res.success) {
          self.openReceiptVerificationModal(res.extractedFields, res.confidences, res.matchedStudents);
        } else {
          App.showToast("Receipt OCR failed: " + (res.message || "Unknown error"), "danger");
        }
      });
    }
  },

  /**
   * Opens Editable Admission Form Verification Modal
   * Highlights uncertain or low confidence fields
   */
  openAdmissionVerificationModal: function(fields, confidences) {
    fields = fields || {};
    confidences = confidences || {};

    var setVal = function(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      el.value = fields[key] || "";

      // Highlight low confidence (< 0.70)
      var conf = parseFloat(confidences[key] !== undefined ? confidences[key] : 1.0);
      if (conf < 0.70 || !fields[key]) {
        el.classList.add("field-low-confidence");
      } else {
        el.classList.remove("field-low-confidence");
      }
    };

    setVal("ocrStudentName", "StudentName");
    setVal("ocrFatherName", "FatherName");
    setVal("ocrMotherName", "MotherName");
    setVal("ocrDOB", "DOB");
    setVal("ocrMobile", "Mobile");
    setVal("ocrWhatsApp", "WhatsApp");
    setVal("ocrEmail", "Email");
    setVal("ocrAddress", "Address");
    setVal("ocrDistrict", "District");
    setVal("ocrPIN", "PIN");
    setVal("ocrQualification", "Qualification");
    setVal("ocrAdmissionDate", "AdmissionDate");

    // Match Course
    var courseSelect = document.getElementById("ocrCourseID");
    if (courseSelect && fields.CourseName) {
      var courseStr = fields.CourseName.toLowerCase();
      for (var i = 0; i < courseSelect.options.length; i++) {
        if (courseSelect.options[i].text.toLowerCase().indexOf(courseStr) !== -1) {
          courseSelect.selectedIndex = i;
          break;
        }
      }
    }

    App.openModal("modalAdmissionVerification");

    // Bind Confirm Button
    var btnConfirm = document.getElementById("btnConfirmAdmission");
    var self = this;
    btnConfirm.onclick = function() {
      self.submitVerifiedAdmission();
    };
  },

  submitVerifiedAdmission: function() {
    var studentData = {
      StudentName: document.getElementById("ocrStudentName").value.trim(),
      FatherName: document.getElementById("ocrFatherName").value.trim(),
      MotherName: document.getElementById("ocrMotherName").value.trim(),
      DOB: document.getElementById("ocrDOB").value,
      Gender: document.getElementById("ocrGender").value,
      Mobile: document.getElementById("ocrMobile").value.trim(),
      WhatsApp: document.getElementById("ocrWhatsApp").value.trim(),
      Email: document.getElementById("ocrEmail").value.trim(),
      Address: document.getElementById("ocrAddress").value.trim(),
      District: document.getElementById("ocrDistrict").value.trim(),
      PIN: document.getElementById("ocrPIN").value.trim(),
      Category: document.getElementById("ocrCategory").value,
      Qualification: document.getElementById("ocrQualification").value.trim(),
      CourseID: document.getElementById("ocrCourseID").value,
      BatchID: document.getElementById("ocrBatchID").value,
      AdmissionDate: document.getElementById("ocrAdmissionDate").value,
      ExternalRegistrationNumber: document.getElementById("ocrExternalRegNo").value.trim(),
      Discount: parseFloat(document.getElementById("ocrDiscount").value) || 0,
      InitialPayment: parseFloat(document.getElementById("ocrInitialPayment").value) || 0,
      InitialPaymentMode: document.getElementById("ocrInitialPaymentMode").value,
      AdmissionFormURL: "Scanned Document Attached"
    };

    if (!studentData.StudentName) {
      App.showToast("Student Name is mandatory.", "danger");
      return;
    }
    if (!studentData.CourseID) {
      App.showToast("Course selection is mandatory.", "danger");
      return;
    }

    var btn = document.getElementById("btnConfirmAdmission");
    btn.disabled = true;
    btn.textContent = "Saving to Google Sheets...";

    App.callApi("createStudent", { studentData: studentData }, function(res) {
      btn.disabled = false;
      btn.textContent = "Confirm & Register Student";

      if (res && res.success) {
        App.closeModal("modalAdmissionVerification");
        App.showToast(res.message, "success");
        Dashboard.loadMetrics();
        Students.loadDirectory();
        App.navigateTo("students");
      } else if (res && res.duplicate) {
        if (confirm("Duplicate Warning: " + res.message + "\nDo you wish to force register this student anyway?")) {
          studentData.bypassDuplicateCheck = true;
          Scanner.submitVerifiedAdmission();
        }
      } else {
        App.showToast("Registration failed: " + (res.message || "Unknown error"), "danger");
      }
    });
  },

  /**
   * Opens Editable Payment Receipt Verification Modal
   */
  openReceiptVerificationModal: function(fields, confidences, matchedStudents) {
    fields = fields || {};
    confidences = confidences || {};
    matchedStudents = matchedStudents || [];

    document.getElementById("ocrRcpNumber").value = fields.ReceiptNumber || "";
    document.getElementById("ocrRcpDate").value = fields.PaymentDate || "";
    document.getElementById("ocrRcpAmount").value = fields.AmountPaid || "";
    document.getElementById("ocrRcpMode").value = fields.PaymentMode || "Cash";
    document.getElementById("ocrRcpTxnRef").value = fields.TransactionReference || "";

    // Render Student Match Options
    var matchContainer = document.getElementById("receiptStudentMatchList");
    matchContainer.innerHTML = "";

    if (matchedStudents.length > 0) {
      matchContainer.innerHTML = "<p style='font-size:12px; font-weight:700; color:#10b981; margin-bottom:8px;'>Found " + matchedStudents.length + " matching student(s):</p>";
      matchedStudents.forEach(function(m, idx) {
        var div = document.createElement("div");
        div.style.padding = "8px 12px";
        div.style.background = idx === 0 ? "#ecfdf5" : "#f8fafc";
        div.style.border = "1px solid #cbd5e1";
        div.style.borderRadius = "6px";
        div.style.marginBottom = "6px";
        div.style.cursor = "pointer";

        div.innerHTML =
          "<label style='display:flex; align-items:center; gap:8px; cursor:pointer;'>" +
          "<input type='radio' name='selectedReceiptStudent' value='" + m.student.StudentID + "' " + (idx === 0 ? "checked" : "") + ">" +
          "<div><strong>" + m.student.StudentName + "</strong> (" + m.student.NICTRegistrationNumber + ") - " + (m.student.Mobile || "No Mobile") +
          "<div style='font-size:11px; color:#64748b;'>" + m.matchReason + " (Score: " + m.score + "%)</div></div></label>";
        matchContainer.appendChild(div);
      });
    } else {
      matchContainer.innerHTML =
        "<div style='padding:10px; background:#fef2f2; border:1px solid #fecaca; border-radius:6px; color:#b91c1c; font-size:12.5px;'>" +
        "No automatic student match found. Search and select manually below.</div>" +
        "<div class='form-group' style='margin-top:8px;'>" +
        "<input type='text' id='manualReceiptStudentSearch' class='form-control' placeholder='Type student name, NICT reg no or mobile...' oninput='Scanner.searchReceiptStudentManual(this.value)'>" +
        "<div id='manualReceiptSearchResults' style='margin-top:4px;'></div></div>";
    }

    App.openModal("modalReceiptVerification");

    var btnConfirm = document.getElementById("btnConfirmReceiptPayment");
    var self = this;
    btnConfirm.onclick = function() {
      self.submitVerifiedPayment();
    };
  },

  searchReceiptStudentManual: function(q) {
    if (!q || q.length < 2) return;
    App.callApi("searchStudents", { query: q }, function(res) {
      var container = document.getElementById("manualReceiptSearchResults");
      if (!container) return;
      container.innerHTML = "";

      if (res && res.students && res.students.length > 0) {
        res.students.slice(0, 5).forEach(function(s) {
          var div = document.createElement("div");
          div.style.padding = "6px 10px";
          div.style.background = "#ffffff";
          div.style.border = "1px solid #cbd5e1";
          div.style.borderRadius = "4px";
          div.style.marginBottom = "4px";
          div.innerHTML =
            "<label style='display:flex; align-items:center; gap:8px; cursor:pointer;'>" +
            "<input type='radio' name='selectedReceiptStudent' value='" + s.StudentID + "' checked>" +
            "<div><strong>" + s.StudentName + "</strong> (" + s.NICTRegistrationNumber + ")</div></label>";
          container.appendChild(div);
        });
      }
    });
  },

  submitVerifiedPayment: function() {
    var selectedRadio = document.querySelector("input[name='selectedReceiptStudent']:checked");
    if (!selectedRadio) {
      App.showToast("Please match and select a student for this receipt.", "danger");
      return;
    }

    var studentId = selectedRadio.value;
    var amount = parseFloat(document.getElementById("ocrRcpAmount").value);
    if (isNaN(amount) || amount <= 0) {
      App.showToast("Valid Amount Paid is required.", "danger");
      return;
    }

    var paymentData = {
      StudentID: studentId,
      ReceiptNumber: document.getElementById("ocrRcpNumber").value.trim(),
      PaymentDate: document.getElementById("ocrRcpDate").value,
      AmountPaid: amount,
      PaymentMode: document.getElementById("ocrRcpMode").value,
      TransactionReference: document.getElementById("ocrRcpTxnRef").value.trim(),
      Remarks: "Scanned Payment Receipt",
      ReceiptImageURL: "Scanned Receipt Attached",
      OCRConfidence: 0.95
    };

    var btn = document.getElementById("btnConfirmReceiptPayment");
    btn.disabled = true;
    btn.textContent = "Recording Payment...";

    App.callApi("recordPayment", { paymentData: paymentData }, function(res) {
      btn.disabled = false;
      btn.textContent = "Confirm Payment & Update Ledger";

      if (res && res.success) {
        App.closeModal("modalReceiptVerification");
        App.showToast(res.message, "success");
        Dashboard.loadMetrics();
        Fees.loadFeeLedger();
        App.navigateTo("fees");
      } else {
        App.showToast("Payment failed: " + (res.message || "Unknown error"), "danger");
      }
    });
  }
};

window.addEventListener("DOMContentLoaded", function() {
  Scanner.init();
});
