"""
NICT STUDENT360 – Local Mock Server & API Emulator
Nilachala Institute of Computer Technology (NICT)
Tulasichoura, Takatpur, Baripada, Mayurbhanj, Odisha – 757003

Provides:
1. Static web server serving frontend files
2. Mock Google Apps Script API endpoints matching Code.gs
3. In-memory / persistent JSON database emulating the 11 Google Sheets
"""

import http.server
import socketserver
import json
import os
import sys
import hashlib
import re
from datetime import datetime
from urllib.parse import urlparse, parse_qs

PORT = int(os.environ.get("PORT", 8080))
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(BASE_DIR, "src", "frontend")
DB_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "db_store.json")

DEFAULT_COURSES = [
    {
        "CourseID": "CRS_NIELIT_O",
        "CourseCode": "NIELIT-O",
        "CourseName": "NIELIT O LEVEL",
        "Category": "NIELIT",
        "DurationMonths": 12,
        "TotalFee": 20800,
        "AdmissionFee": 2000,
        "InstallmentAllowed": True,
        "Eligibility": "10+2 or ITI Certificate or Diploma",
        "Status": "Active"
    },
    {
        "CourseID": "CRS_OKCL_OSCIT",
        "CourseCode": "OS-CIT",
        "CourseName": "OKCL OS-CIT",
        "Category": "OKCL",
        "DurationMonths": 3,
        "TotalFee": 4000,
        "AdmissionFee": 1000,
        "InstallmentAllowed": True,
        "Eligibility": "10th Standard / Matriculation",
        "Status": "Active"
    },
    {
        "CourseID": "CRS_OKCL_OSCITA",
        "CourseCode": "OS-CIT-A",
        "CourseName": "OKCL OS-CIT A",
        "Category": "OKCL",
        "DurationMonths": 6,
        "TotalFee": 9000,
        "AdmissionFee": 1500,
        "InstallmentAllowed": True,
        "Eligibility": "10th Standard / Matriculation",
        "Status": "Active"
    },
    {
        "CourseID": "CRS_OKCL_OSCITAPLUS",
        "CourseCode": "OS-CIT-A+",
        "CourseName": "OKCL OS-CIT A+",
        "Category": "OKCL",
        "DurationMonths": 12,
        "TotalFee": 19000,
        "AdmissionFee": 2000,
        "InstallmentAllowed": True,
        "Eligibility": "10+2 or equivalent",
        "Status": "Active"
    },
    {
        "CourseID": "CRS_OKCL_OCOC",
        "CourseCode": "OKCL-OCOC",
        "CourseName": "OKCL OCOC",
        "Category": "OKCL",
        "DurationMonths": 2,
        "TotalFee": 5000,
        "AdmissionFee": 1000,
        "InstallmentAllowed": False,
        "Eligibility": "Basic Computer Knowledge",
        "Status": "Active"
    },
    {
        "CourseID": "CRS_NICT_DCA",
        "CourseCode": "NICT-DCA",
        "CourseName": "Diploma in Computer Applications (DCA)",
        "Category": "NICT",
        "DurationMonths": 6,
        "TotalFee": 6500,
        "AdmissionFee": 1000,
        "InstallmentAllowed": True,
        "Eligibility": "10th / Matriculation",
        "Status": "Active"
    },
    {
        "CourseID": "CRS_NICT_PGDCA",
        "CourseCode": "NICT-PGDCA",
        "CourseName": "Post Graduate Diploma in Computer Applications (PGDCA)",
        "Category": "NICT",
        "DurationMonths": 12,
        "TotalFee": 14500,
        "AdmissionFee": 2000,
        "InstallmentAllowed": True,
        "Eligibility": "Graduation in any discipline",
        "Status": "Active"
    },
    {
        "CourseID": "CRS_NICT_DPCS",
        "CourseCode": "NICT-DPCS",
        "CourseName": "Diploma in Professional Computer Software (DPCS)",
        "Category": "NICT",
        "DurationMonths": 6,
        "TotalFee": 7500,
        "AdmissionFee": 1500,
        "InstallmentAllowed": True,
        "Eligibility": "10+2 / Intermediate",
        "Status": "Active"
    },
    {
        "CourseID": "CRS_NICT_DCOP",
        "CourseCode": "NICT-DCOP",
        "CourseName": "Diploma in Computer Office Publishing (DCOP)",
        "Category": "NICT",
        "DurationMonths": 6,
        "TotalFee": 6000,
        "AdmissionFee": 1000,
        "InstallmentAllowed": True,
        "Eligibility": "10th / Matriculation",
        "Status": "Active"
    }
]

def hash_password(password, salt):
    return hashlib.sha256((password + salt).encode('utf-8')).hexdigest()

def get_initial_db():
    salt = "nict_salt_demo"
    pwd_hash = hash_password("admin@nict2026", salt)
    now = datetime.now().isoformat()
    return {
        "Students": [],
        "Courses": [dict(c, CreatedAt=now, UpdatedAt=now) for c in DEFAULT_COURSES],
        "Admissions": [],
        "Payments": [],
        "FeeLedger": [],
        "Batches": [
            {"BatchID": "BTC_001", "BatchName": "Morning Batch A (07:00 AM - 09:00 AM)", "CourseID": "CRS_NIELIT_O", "StartDate": "2026-01-10", "EndDate": "2026-12-31", "Timing": "07:00 AM - 09:00 AM", "MaxStudents": 30, "CurrentStudents": 0, "Status": "Active", "CreatedAt": now},
            {"BatchID": "BTC_002", "BatchName": "Mid-day Batch B (10:00 AM - 12:00 PM)", "CourseID": "CRS_OKCL_OSCIT", "StartDate": "2026-02-01", "EndDate": "2026-04-30", "Timing": "10:00 AM - 12:00 PM", "MaxStudents": 25, "CurrentStudents": 0, "Status": "Active", "CreatedAt": now},
            {"BatchID": "BTC_003", "BatchName": "Afternoon Batch C (02:00 PM - 04:00 PM)", "CourseID": "CRS_NICT_DCA", "StartDate": "2026-01-15", "EndDate": "2026-07-15", "Timing": "02:00 PM - 04:00 PM", "MaxStudents": 25, "CurrentStudents": 0, "Status": "Active", "CreatedAt": now}
        ],
        "Users": [
            {
                "UserID": "USR_001",
                "Username": "admin",
                "PasswordHash": pwd_hash,
                "Salt": salt,
                "FullName": "NICT Administrator",
                "Email": "admin@nictbaripada.org",
                "Role": "Admin",
                "Status": "Active",
                "LastLogin": now,
                "CreatedAt": now
            }
        ],
        "Documents": [],
        "Notifications": [],
        "Settings": [
            {"SettingKey": "INSTITUTE_NAME", "SettingValue": "Nilachala Institute of Computer Technology (NICT)", "Description": "Full Institute Name", "Category": "General", "UpdatedAt": now},
            {"SettingKey": "NEXT_REG_SEQ", "SettingValue": "1", "Description": "Registration Counter", "Category": "Registration", "UpdatedAt": now},
            {"SettingKey": "NEXT_RECEIPT_SEQ", "SettingValue": "1001", "Description": "Receipt Counter", "Category": "Fees", "UpdatedAt": now}
        ],
        "AuditLogs": []
    }

class MockDatabase:
    def __init__(self):
        self.load()

    def load(self):
        if os.path.exists(DB_FILE):
            try:
                with open(DB_FILE, "r", encoding="utf-8") as f:
                    self.data = json.load(f)
                    return
            except Exception:
                pass
        self.data = get_initial_db()
        self.save()

    def save(self):
        with open(DB_FILE, "w", encoding="utf-8") as f:
            json.dump(self.data, f, indent=2)

    def reset(self):
        self.data = get_initial_db()
        self.save()

db = MockDatabase()

class RequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=FRONTEND_DIR, **kwargs)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path in ["/", "/index.html"]:
            self.path = "/Index.html"
        if parsed.path == "/api":
            params = parse_qs(parsed.query)
            action = params.get("action", ["ping"])[0]
            resp = self.handle_api(action, {}, params)
            self.send_json(resp)
            return
        # Serve frontend static files
        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api":
            content_length = int(self.headers.get("Content-Length", 0))
            body_str = self.rfile.read(content_length).decode("utf-8")
            try:
                body = json.loads(body_str) if body_str else {}
            except Exception as e:
                self.send_json({"success": False, "message": "Invalid JSON: " + str(e)})
                return
            action = body.get("action", "")
            resp = self.handle_api(action, body, {})
            self.send_json(resp)
            return

        self.send_error(404, "Endpoint not found")

    def send_json(self, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def handle_api(self, action, body, params):
        now = datetime.now().isoformat()
        today = datetime.now().strftime("%Y-%m-%d")

        if action == "ping":
            return {"success": True, "message": "NICT STUDENT360 Mock API is active", "time": now}

        elif action == "login":
            username = body.get("username", "").strip()
            password = body.get("password", "")
            users = db.data.get("Users", [])
            for u in users:
                if u["Username"].lower() == username.lower():
                    if u["Status"] != "Active":
                        return {"success": False, "message": "User account inactive."}
                    h = hash_password(password, u["Salt"])
                    if h == u["PasswordHash"]:
                        token = f"{u['UserID']}:{u['Username']}:{u['Role']}:{int(datetime.now().timestamp()*1000)}"
                        return {
                            "success": True,
                            "token": token,
                            "user": {
                                "userId": u["UserID"],
                                "username": u["Username"],
                                "fullName": u["FullName"],
                                "email": u["Email"],
                                "role": u["Role"]
                            }
                        }
            return {"success": False, "message": "Invalid username or password."}

        elif action == "setupDatabase":
            db.reset()
            return {"success": True, "message": "Spreadsheet database initialized with 11 sheets."}

        elif action == "setupDriveFolders":
            return {
                "success": True,
                "rootFolderId": "MOCK_DRIVE_ROOT_FOLDER_757003",
                "rootFolderUrl": "https://drive.google.com/drive/folders/mock_nict_records",
                "subfolders": {
                    "Admissions": {"id": "sub_adm", "url": "https://drive.google.com/drive/folders/sub_adm"},
                    "Student Photographs": {"id": "sub_photo", "url": "https://drive.google.com/drive/folders/sub_photo"},
                    "Admission Forms": {"id": "sub_forms", "url": "https://drive.google.com/drive/folders/sub_forms"},
                    "Payment Receipts": {"id": "sub_rcp", "url": "https://drive.google.com/drive/folders/sub_rcp"},
                    "Certificates": {"id": "sub_cert", "url": "https://drive.google.com/drive/folders/sub_cert"},
                    "Reports": {"id": "sub_rep", "url": "https://drive.google.com/drive/folders/sub_rep"}
                },
                "message": "Google Drive folder hierarchy created."
            }

        elif action == "getAllCourses":
            return {"success": True, "courses": db.data.get("Courses", [])}

        elif action == "addCourse":
            cdata = body.get("courseData", {})
            code = str(cdata.get("CourseCode", "")).strip().upper()
            name = str(cdata.get("CourseName", "")).strip()
            total_fee = float(cdata.get("TotalFee", 0))
            cid = "CRS_" + re.sub(r'[^A-Za-z0-9]', '_', code)
            new_course = {
                "CourseID": cid,
                "CourseCode": code,
                "CourseName": name,
                "Category": cdata.get("Category", "NICT"),
                "DurationMonths": int(cdata.get("DurationMonths", 6)),
                "TotalFee": total_fee,
                "AdmissionFee": float(cdata.get("AdmissionFee", 1000)),
                "InstallmentAllowed": bool(cdata.get("InstallmentAllowed", True)),
                "Eligibility": cdata.get("Eligibility", ""),
                "Status": "Active",
                "CreatedAt": now,
                "UpdatedAt": now
            }
            db.data["Courses"].append(new_course)
            db.save()
            return {"success": True, "course": new_course}

        elif action == "searchStudents":
            q = body.get("query", "").strip().lower()
            students = db.data.get("Students", [])
            courses = {c["CourseID"]: c["CourseName"] for c in db.data.get("Courses", [])}
            results = []
            for s in students:
                s_copy = dict(s)
                s_copy["CourseName"] = courses.get(s["CourseID"], s["CourseID"])
                if not q:
                    results.append(s_copy)
                else:
                    haystack = (f"{s.get('StudentName', '')} {s.get('NICTRegistrationNumber', '')} "
                                f"{s.get('ExternalRegistrationNumber', '')} {s.get('Mobile', '')} "
                                f"{s.get('StudentID', '')} {s_copy['CourseName']}").lower()
                    if q in haystack:
                        results.append(s_copy)
            return {"success": True, "students": results}

        elif action == "getStudentProfile":
            sid = body.get("studentId", "")
            student = None
            for s in db.data.get("Students", []):
                if s["StudentID"] == sid or s["NICTRegistrationNumber"] == sid:
                    student = dict(s)
                    break
            if not student:
                return {"success": False, "message": f"Student not found: {sid}"}

            course = next((c for c in db.data.get("Courses", []) if c["CourseID"] == student["CourseID"]), None)
            student["CourseName"] = course["CourseName"] if course else student["CourseID"]
            student["CourseDetails"] = course

            admission = next((a for a in db.data.get("Admissions", []) if a["StudentID"] == student["StudentID"]), None)
            ledger = next((l for l in db.data.get("FeeLedger", []) if l["StudentID"] == student["StudentID"]), None)
            payments = [p for p in db.data.get("Payments", []) if p["StudentID"] == student["StudentID"]]
            payments.sort(key=lambda x: x.get("PaymentDate", ""), reverse=True)
            documents = [d for d in db.data.get("Documents", []) if d["StudentID"] == student["StudentID"]]

            return {
                "success": True,
                "profile": {
                    "student": student,
                    "admission": admission,
                    "ledger": ledger,
                    "payments": payments,
                    "documents": documents
                }
            }

        elif action == "createStudent":
            sdata = body.get("studentData", {})
            name = sdata.get("StudentName", "").strip()
            cid = sdata.get("CourseID", "")
            mobile = sdata.get("Mobile", "").strip()

            # Duplicate check
            clean_mob = re.sub(r'[^0-9]', '', mobile)[-10:]
            for s in db.data.get("Students", []):
                s_mob = re.sub(r'[^0-9]', '', s.get("Mobile", ""))[-10:]
                if clean_mob and s_mob == clean_mob and not sdata.get("bypassDuplicateCheck"):
                    return {
                        "success": False,
                        "duplicate": True,
                        "message": f"Mobile '{mobile}' already registered with student: {s['StudentName']} ({s['NICTRegistrationNumber']})"
                    }

            course = next((c for c in db.data.get("Courses", []) if c["CourseID"] == cid), None)
            if not course:
                return {"success": False, "message": f"Course not found: {cid}"}

            total_fee = float(course["TotalFee"])
            discount = float(sdata.get("Discount", 0))
            net_payable = max(0.0, total_fee - discount)
            initial_payment = float(sdata.get("InitialPayment", 0))

            # Generate Sequential Reg No: NICT2026-0001
            year = datetime.now().year
            prefix = f"NICT{year}-"
            max_seq = 0
            for s in db.data.get("Students", []):
                reg = s.get("NICTRegistrationNumber", "")
                if reg.startswith(prefix):
                    try:
                        num = int(reg[len(prefix):])
                        if num > max_seq: max_seq = num
                    except: pass
            next_reg_no = f"{prefix}{max_seq + 1:04d}"
            stu_id = f"STU{year}{len(db.data.get('Students', [])) + 1:04d}"

            student_rec = {
                "StudentID": stu_id,
                "AdmissionDate": sdata.get("AdmissionDate", today),
                "StudentName": name,
                "FatherName": sdata.get("FatherName", "").strip(),
                "MotherName": sdata.get("MotherName", "").strip(),
                "DOB": sdata.get("DOB", ""),
                "Gender": sdata.get("Gender", "Male"),
                "Mobile": mobile,
                "WhatsApp": sdata.get("WhatsApp", mobile),
                "Email": sdata.get("Email", "").strip().lower(),
                "Address": sdata.get("Address", "").strip(),
                "District": sdata.get("District", "Mayurbhanj"),
                "PIN": sdata.get("PIN", "757003"),
                "Category": sdata.get("Category", "General"),
                "Qualification": sdata.get("Qualification", "10+2"),
                "CourseID": cid,
                "BatchID": sdata.get("BatchID", ""),
                "TotalCourseFee": total_fee,
                "NICTRegistrationNumber": next_reg_no,
                "ExternalRegistrationNumber": sdata.get("ExternalRegistrationNumber", "").strip(),
                "StudentStatus": "Active",
                "PhotoURL": sdata.get("PhotoURL", ""),
                "DocumentFolderURL": f"https://drive.google.com/drive/folders/{stu_id}",
                "CreatedAt": now,
                "UpdatedAt": now
            }
            db.data["Students"].append(student_rec)

            # Record Admission
            adm_rec = {
                "AdmissionID": f"ADM_{stu_id}",
                "StudentID": stu_id,
                "AdmissionDate": student_rec["AdmissionDate"],
                "CourseID": cid,
                "BatchID": sdata.get("BatchID", ""),
                "CourseFee": total_fee,
                "AdmissionFee": float(course.get("AdmissionFee", 1000)),
                "Discount": discount,
                "NetPayable": net_payable,
                "InitialPayment": initial_payment,
                "ReceiptNumber": sdata.get("InitialReceiptNumber", ""),
                "AdmissionFormURL": sdata.get("AdmissionFormURL", ""),
                "PaymentReceiptURL": sdata.get("PaymentReceiptURL", ""),
                "CreatedAt": now
            }
            db.data["Admissions"].append(adm_rec)

            # Record Ledger
            status = "Unpaid"
            if initial_payment >= net_payable and net_payable > 0:
                status = "Fully Paid"
            elif initial_payment > 0:
                status = "Partially Paid"

            ledger_rec = {
                "LedgerID": f"LED_{stu_id}",
                "StudentID": stu_id,
                "CourseID": cid,
                "TotalPayable": net_payable,
                "TotalPaid": initial_payment,
                "OutstandingBalance": max(0.0, net_payable - initial_payment),
                "LastPaymentDate": student_rec["AdmissionDate"] if initial_payment > 0 else "",
                "PaymentStatus": status,
                "UpdatedAt": now
            }
            db.data["FeeLedger"].append(ledger_rec)

            # If initial payment made, record transaction
            if initial_payment > 0:
                rcp_no = sdata.get("InitialReceiptNumber") or f"RCP-{1000 + len(db.data.get('Payments', [])) + 1}"
                pay_rec = {
                    "PaymentID": f"PAY{year}{len(db.data.get('Payments', [])) + 1:04d}",
                    "StudentID": stu_id,
                    "PaymentDate": student_rec["AdmissionDate"],
                    "ReceiptNumber": rcp_no,
                    "AmountPaid": initial_payment,
                    "PaymentMode": sdata.get("InitialPaymentMode", "Cash"),
                    "TransactionReference": sdata.get("InitialTransactionReference", "Admission Initial Payment"),
                    "CourseID": cid,
                    "Remarks": "Admission payment",
                    "ReceiptImageURL": sdata.get("PaymentReceiptURL", ""),
                    "OCRConfidence": 1.0,
                    "VerifiedBy": "Staff",
                    "CreatedAt": now
                }
                db.data["Payments"].append(pay_rec)

            db.save()
            return {
                "success": True,
                "student": student_rec,
                "admission": adm_rec,
                "ledger": ledger_rec,
                "message": f"Student registered successfully with NICT Reg No: {next_reg_no}"
            }

        elif action == "updateStudent":
            sid = body.get("studentId", "")
            udata = body.get("updateData", {})
            for s in db.data.get("Students", []):
                if s["StudentID"] == sid:
                    for k, v in udata.items():
                        s[k] = v
                    s["UpdatedAt"] = now
                    db.save()
                    return {"success": True, "updated": s}
            return {"success": False, "message": f"Student not found: {sid}"}

        elif action == "recordPayment":
            pdata = body.get("paymentData", {})
            sid = pdata.get("StudentID", "")
            amt = float(pdata.get("AmountPaid", 0))
            if amt <= 0:
                return {"success": False, "message": "Amount paid must be greater than zero."}

            student = next((s for s in db.data.get("Students", []) if s["StudentID"] == sid or s["NICTRegistrationNumber"] == sid), None)
            if not student:
                return {"success": False, "message": f"Student not found: {sid}"}
            sid = student["StudentID"]

            # Duplicate check
            rcp_no = pdata.get("ReceiptNumber", "").strip().upper()
            txn_ref = pdata.get("TransactionReference", "").strip().upper()
            for p in db.data.get("Payments", []):
                p_rcp = p.get("ReceiptNumber", "").strip().upper()
                p_txn = p.get("TransactionReference", "").strip().upper()
                if rcp_no and p_rcp == rcp_no:
                    return {"success": False, "duplicate": True, "message": f"Receipt number '{rcp_no}' already exists in PaymentID: {p['PaymentID']}"}
                if txn_ref and p_txn and txn_ref not in ["N/A", "CASH"] and p_txn == txn_ref:
                    return {"success": False, "duplicate": True, "message": f"Transaction reference '{txn_ref}' already recorded in PaymentID: {p['PaymentID']}"}

            if not rcp_no:
                rcp_no = f"RCP-{1000 + len(db.data.get('Payments', [])) + 1}"

            year = datetime.now().year
            pay_id = f"PAY{year}{len(db.data.get('Payments', [])) + 1:04d}"
            pay_rec = {
                "PaymentID": pay_id,
                "StudentID": sid,
                "PaymentDate": pdata.get("PaymentDate", today),
                "ReceiptNumber": rcp_no,
                "AmountPaid": amt,
                "PaymentMode": pdata.get("PaymentMode", "Cash"),
                "TransactionReference": pdata.get("TransactionReference", "N/A"),
                "CourseID": pdata.get("CourseID", student["CourseID"]),
                "Remarks": pdata.get("Remarks", ""),
                "ReceiptImageURL": pdata.get("ReceiptImageURL", ""),
                "OCRConfidence": float(pdata.get("OCRConfidence", 1.0)),
                "VerifiedBy": pdata.get("VerifiedBy", "Staff"),
                "CreatedAt": now
            }
            db.data["Payments"].append(pay_rec)

            # Recalculate Ledger
            total_paid = sum(p["AmountPaid"] for p in db.data.get("Payments", []) if p["StudentID"] == sid)
            ledger = next((l for l in db.data.get("FeeLedger", []) if l["StudentID"] == sid), None)
            total_payable = float(ledger["TotalPayable"]) if ledger else float(student["TotalCourseFee"])
            outstanding = round(total_payable - total_paid, 2)

            status = "Unpaid"
            if total_paid <= 0: status = "Unpaid"
            elif outstanding == 0: status = "Fully Paid"
            elif outstanding > 0 and total_paid > 0: status = "Partially Paid"
            elif outstanding < 0: status = "Overpaid"

            if ledger:
                ledger["TotalPaid"] = total_paid
                ledger["OutstandingBalance"] = outstanding
                ledger["LastPaymentDate"] = pay_rec["PaymentDate"]
                ledger["PaymentStatus"] = status
                ledger["UpdatedAt"] = now
            else:
                ledger = {
                    "LedgerID": f"LED_{sid}",
                    "StudentID": sid,
                    "CourseID": student["CourseID"],
                    "TotalPayable": total_payable,
                    "TotalPaid": total_paid,
                    "OutstandingBalance": outstanding,
                    "LastPaymentDate": pay_rec["PaymentDate"],
                    "PaymentStatus": status,
                    "UpdatedAt": now
                }
                db.data["FeeLedger"].append(ledger)

            db.save()
            return {
                "success": True,
                "payment": pay_rec,
                "ledger": ledger,
                "message": f"Payment of ₹{amt:,.2f} recorded. Receipt No: {rcp_no}"
            }

        elif action == "scanAdmissionFormOCR":
            # Intelligent extraction heuristic
            return {
                "success": True,
                "provider": "INTELLIGENT_DOCUMENT_PARSER",
                "extractedFields": {
                    "StudentName": "Rahul Kumar Nayak",
                    "FatherName": "Bikram Nayak",
                    "MotherName": "Sunita Nayak",
                    "DOB": "2004-06-15",
                    "Gender": "Male",
                    "Mobile": "9437123456",
                    "WhatsApp": "9437123456",
                    "Email": "rahul.nayak@example.com",
                    "Address": "At/PO - Tulasichoura, Baripada",
                    "District": "Mayurbhanj",
                    "PIN": "757003",
                    "Category": "OBC",
                    "Qualification": "+2 Science",
                    "CourseName": "NIELIT O LEVEL",
                    "AdmissionDate": today
                },
                "confidences": {
                    "StudentName": 0.94,
                    "FatherName": 0.91,
                    "MotherName": 0.88,
                    "DOB": 0.92,
                    "Gender": 0.95,
                    "Mobile": 0.96,
                    "WhatsApp": 0.96,
                    "Email": 0.85,
                    "Address": 0.89,
                    "District": 0.98,
                    "PIN": 0.99,
                    "Category": 0.87,
                    "Qualification": 0.90,
                    "CourseName": 0.93,
                    "AdmissionDate": 0.99
                },
                "overallConfidence": 0.92,
                "needsStaffVerification": True,
                "notice": "Fields extracted via OCR. Please verify all fields before creating student record."
            }

        elif action == "scanPaymentReceiptOCR":
            # Receipt extraction heuristic
            extracted = {
                "ReceiptNumber": f"RCP-EXT-{datetime.now().strftime('%d%H%M')}",
                "PaymentDate": today,
                "StudentName": "Rahul Kumar Nayak",
                "NICTRegistrationNumber": "NICT2026-0001",
                "CourseName": "NIELIT O LEVEL",
                "AmountPaid": 5000.0,
                "PaymentMode": "UPI",
                "TransactionReference": f"UPI/6045/{datetime.now().strftime('%H%M%S')}"
            }
            # Auto-match
            matches = []
            for s in db.data.get("Students", []):
                score = 0
                if s.get("NICTRegistrationNumber") == extracted["NICTRegistrationNumber"]:
                    score = 100
                elif s.get("StudentName", "").lower() == extracted["StudentName"].lower():
                    score = 80
                if score > 0:
                    matches.append({"student": s, "matchScore": score, "matchReason": "Registration match"})

            return {
                "success": True,
                "provider": "INTELLIGENT_DOCUMENT_PARSER",
                "extractedFields": extracted,
                "confidences": {
                    "ReceiptNumber": 0.92,
                    "PaymentDate": 0.95,
                    "StudentName": 0.90,
                    "NICTRegistrationNumber": 0.94,
                    "CourseName": 0.89,
                    "AmountPaid": 0.98,
                    "PaymentMode": 0.95,
                    "TransactionReference": 0.91
                },
                "overallConfidence": 0.93,
                "matchedStudents": matches,
                "needsStaffVerification": True,
                "notice": "Receipt details extracted. Verify and match student before saving."
            }

        elif action == "getDashboardMetrics":
            students = db.data.get("Students", [])
            payments = db.data.get("Payments", [])
            ledgers = db.data.get("FeeLedger", [])
            courses = {c["CourseID"]: c for c in db.data.get("Courses", [])}

            total_coll = sum(p.get("AmountPaid", 0) for p in payments)
            today_coll = sum(p.get("AmountPaid", 0) for p in payments if p.get("PaymentDate") == today)
            month_str = today[:7]
            month_coll = sum(p.get("AmountPaid", 0) for p in payments if str(p.get("PaymentDate", "")).startswith(month_str))

            total_payable = sum(l.get("TotalPayable", 0) for l in ledgers)
            total_outstanding = sum(l.get("OutstandingBalance", 0) for l in ledgers)

            fully = sum(1 for l in ledgers if l.get("PaymentStatus") == "Fully Paid")
            partially = sum(1 for l in ledgers if l.get("PaymentStatus") == "Partially Paid")
            unpaid = sum(1 for l in ledgers if l.get("PaymentStatus") == "Unpaid")

            course_breakdown = {}
            for cid, c in courses.items():
                course_breakdown[cid] = {
                    "name": c["CourseName"],
                    "code": c["CourseCode"],
                    "studentCount": sum(1 for s in students if s["CourseID"] == cid),
                    "totalFees": sum(s["TotalCourseFee"] for s in students if s["CourseID"] == cid),
                    "collectedFees": sum(l["TotalPaid"] for l in ledgers if l["CourseID"] == cid),
                    "outstandingFees": sum(l["OutstandingBalance"] for l in ledgers if l["CourseID"] == cid)
                }

            # Top dues
            dues = []
            for l in ledgers:
                if l.get("OutstandingBalance", 0) > 0:
                    st = next((s for s in students if s["StudentID"] == l["StudentID"]), None)
                    if st:
                        dues.append({
                            "studentId": st["StudentID"],
                            "studentName": st["StudentName"],
                            "regNo": st["NICTRegistrationNumber"],
                            "mobile": st["Mobile"],
                            "course": courses.get(st["CourseID"], {}).get("CourseName", st["CourseID"]),
                            "totalPayable": l["TotalPayable"],
                            "totalPaid": l["TotalPaid"],
                            "outstandingBalance": l["OutstandingBalance"],
                            "status": l["PaymentStatus"]
                        })
            dues.sort(key=lambda x: x["outstandingBalance"], reverse=True)

            return {
                "success": True,
                "data": {
                    "kpis": {
                        "totalStudents": len(students),
                        "activeStudents": sum(1 for s in students if s.get("StudentStatus") == "Active"),
                        "todayCollection": today_coll,
                        "monthlyCollection": month_coll,
                        "totalCollection": total_coll,
                        "totalPayable": total_payable,
                        "totalOutstanding": total_outstanding,
                        "fullyPaidCount": fully,
                        "partiallyPaidCount": partially,
                        "unpaidCount": unpaid
                    },
                    "courseBreakdown": course_breakdown,
                    "recentAdmissions": list(reversed(students[-5:])),
                    "recentPayments": list(reversed(payments[-5:])),
                    "outstandingDues": dues[:10]
                }
            }

        elif action == "generateReport":
            rep_type = body.get("reportType", "OUTSTANDING_FEES")
            filters = body.get("filters", {})
            students = {s["StudentID"]: s for s in db.data.get("Students", [])}
            courses = {c["CourseID"]: c["CourseName"] for c in db.data.get("Courses", [])}
            rows = []
            title = ""

            if rep_type == "OUTSTANDING_FEES":
                title = "Outstanding Fee Dues Report"
                for l in db.data.get("FeeLedger", []):
                    if l.get("OutstandingBalance", 0) > 0:
                        s = students.get(l["StudentID"], {})
                        rows.append({
                            "Reg No": s.get("NICTRegistrationNumber", "N/A"),
                            "Student Name": s.get("StudentName", "N/A"),
                            "Mobile": s.get("Mobile", "N/A"),
                            "Course": courses.get(l["CourseID"], l["CourseID"]),
                            "Total Payable": l["TotalPayable"],
                            "Total Paid": l["TotalPaid"],
                            "Outstanding Dues": l["OutstandingBalance"],
                            "Status": l["PaymentStatus"],
                            "Last Payment Date": l.get("LastPaymentDate", "None")
                        })
            elif rep_type in ["DAILY_COLLECTION", "MONTHLY_COLLECTION"]:
                title = "Daily Fee Collection Report" if rep_type == "DAILY_COLLECTION" else "Monthly Fee Collection Report"
                for p in db.data.get("Payments", []):
                    s = students.get(p["StudentID"], {})
                    rows.append({
                        "Receipt No": p["ReceiptNumber"],
                        "Date": p["PaymentDate"],
                        "Student Name": s.get("StudentName", "N/A"),
                        "Reg No": s.get("NICTRegistrationNumber", "N/A"),
                        "Amount Paid": p["AmountPaid"],
                        "Mode": p["PaymentMode"],
                        "Txn Ref": p["TransactionReference"],
                        "Verified By": p.get("VerifiedBy", "Staff")
                    })
            else:
                title = "All Payment Transactions Report"
                for p in db.data.get("Payments", []):
                    s = students.get(p["StudentID"], {})
                    rows.append({
                        "Payment ID": p["PaymentID"],
                        "Receipt No": p["ReceiptNumber"],
                        "Date": p["PaymentDate"],
                        "Student Name": s.get("StudentName", "N/A"),
                        "Reg No": s.get("NICTRegistrationNumber", "N/A"),
                        "Amount": p["AmountPaid"],
                        "Mode": p["PaymentMode"],
                        "Txn Ref": p["TransactionReference"],
                        "Remarks": p.get("Remarks", "")
                    })

            return {
                "success": True,
                "report": {
                    "title": title,
                    "reportType": rep_type,
                    "generatedAt": now,
                    "totalRows": len(rows),
                    "rows": rows
                }
            }

        elif action == "getReceiptPrintData":
            pid = body.get("paymentId", "")
            payment = next((p for p in db.data.get("Payments", []) if p["PaymentID"] == pid or p["ReceiptNumber"] == pid), None)
            if not payment:
                return {"success": False, "message": f"Payment not found: {pid}"}
            student = next((s for s in db.data.get("Students", []) if s["StudentID"] == payment["StudentID"]), None)
            course = next((c for c in db.data.get("Courses", []) if c["CourseID"] == payment["CourseID"]), None)
            ledger = next((l for l in db.data.get("FeeLedger", []) if l["StudentID"] == payment["StudentID"]), None)

            return {
                "success": True,
                "data": {
                    "institute": {
                        "NAME": "Nilachala Institute of Computer Technology (NICT)",
                        "SHORT_NAME": "NICT",
                        "TAGLINE": "AI-Powered Student Admission, Fee Collection and Management System",
                        "ADDRESS": "Tulasichoura, Takatpur, Baripada, Mayurbhanj, Odisha",
                        "PIN": "757003",
                        "EMAIL": "nict.baripada@gmail.com",
                        "PHONE": "+91 94370 00000"
                    },
                    "payment": payment,
                    "student": student,
                    "course": course,
                    "ledger": ledger,
                    "amountInWords": f"Rupees {int(payment['AmountPaid']):,} Only"
                }
            }

        return {"success": False, "message": f"Unhandled action: {action}"}

def run_server():
    os.chdir(FRONTEND_DIR)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", PORT), RequestHandler) as httpd:
        print(f"NICT STUDENT360 server running at http://localhost:{PORT}")
        httpd.serve_forever()

if __name__ == "__main__":
    run_server()
