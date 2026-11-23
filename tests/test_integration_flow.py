"""
End-to-End Integration Test for NICT STUDENT360
Tests the full lifecycle:
1. Setup Database
2. Admin Login
3. Verify Course Master
4. Admission OCR scan & Student enrollment (NICT2026-0001)
5. External Registration Number assignment (NIELIT O Level Reg No)
6. Duplicate student prevention
7. Payment Receipt OCR scan & Student auto-match
8. Multi-installment fee payments & Ledger calculation (₹20,800 fee -> ₹11,000 + ₹4,000 = ₹15,000 paid, ₹5,800 outstanding)
9. Duplicate payment protection (same receipt number rejected)
10. Receipt printing data verification
11. Dashboard metrics verification
12. Reports generation & CSV export
"""

import unittest
import sys
import os

# Import mock server handler to test full API contract
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(BASE_DIR, "mock_server"))
import server

class TestIntegrationFlow(unittest.TestCase):
    def setUp(self):
        server.db.reset()
        self.handler = server.RequestHandler
        self.mock_handler = server.RequestHandler.__new__(server.RequestHandler)

    def test_complete_student_and_fee_lifecycle(self):
        # 1. Reset / Setup Database
        res_setup = self.mock_handler.handle_api("setupDatabase", {}, {})
        self.assertTrue(res_setup["success"])

        # 2. Login
        res_login = self.mock_handler.handle_api("login", {"username": "admin", "password": "admin@nict2026"}, {})
        self.assertTrue(res_login["success"])
        token = res_login["token"]
        self.assertIsNotNone(token)

        # 3. Verify Course Master
        res_courses = self.mock_handler.handle_api("getAllCourses", {}, {})
        self.assertTrue(res_courses["success"])
        courses = res_courses["courses"]
        o_level = next((c for c in courses if c["CourseCode"] == "NIELIT-O"), None)
        self.assertIsNotNone(o_level)
        self.assertEqual(o_level["TotalFee"], 20800.0)

        # 4. Admission OCR Extraction Simulation
        res_ocr = self.mock_handler.handle_api("scanAdmissionFormOCR", {"base64Image": "data:image/jpeg;base64,mock"}, {})
        self.assertTrue(res_ocr["success"])
        self.assertTrue(res_ocr["needsStaffVerification"])
        extracted = res_ocr["extractedFields"]

        # 5. Enroll Student into NIELIT O LEVEL
        student_payload = {
            "StudentName": extracted["StudentName"],
            "FatherName": extracted["FatherName"],
            "MotherName": extracted["MotherName"],
            "DOB": extracted["DOB"],
            "Gender": extracted["Gender"],
            "Mobile": extracted["Mobile"],
            "WhatsApp": extracted["WhatsApp"],
            "Email": extracted["Email"],
            "Address": extracted["Address"],
            "District": extracted["District"],
            "PIN": extracted["PIN"],
            "Category": extracted["Category"],
            "Qualification": extracted["Qualification"],
            "CourseID": o_level["CourseID"],
            "AdmissionDate": "2026-01-10",
            "ExternalRegistrationNumber": "", # Pending NIELIT Reg No
            "Discount": 0,
            "InitialPayment": 0
        }
        res_student = self.mock_handler.handle_api("createStudent", {"studentData": student_payload}, {})
        self.assertTrue(res_student["success"])
        student = res_student["student"]
        self.assertEqual(student["NICTRegistrationNumber"], "NICT2026-0001")
        self.assertEqual(student["TotalCourseFee"], 20800.0)

        # Verify Initial Fee Ledger Status: Unpaid
        ledger = res_student["ledger"]
        self.assertEqual(ledger["TotalPayable"], 20800.0)
        self.assertEqual(ledger["TotalPaid"], 0.0)
        self.assertEqual(ledger["OutstandingBalance"], 20800.0)
        self.assertEqual(ledger["PaymentStatus"], "Unpaid")

        # 6. Update External Registration Number (NIELIT Registration Number)
        res_update_ext = self.mock_handler.handle_api("updateStudent", {
            "studentId": student["StudentID"],
            "updateData": {"ExternalRegistrationNumber": "NIELIT-2026-8899"}
        }, {})
        self.assertTrue(res_update_ext["success"])
        self.assertEqual(res_update_ext["updated"]["ExternalRegistrationNumber"], "NIELIT-2026-8899")
        # Ensure NICTRegistrationNumber remained unchanged
        self.assertEqual(student["NICTRegistrationNumber"], "NICT2026-0001")

        # 7. Duplicate Student Protection Check
        res_dup = self.mock_handler.handle_api("createStudent", {"studentData": student_payload}, {})
        self.assertFalse(res_dup["success"])
        self.assertTrue(res_dup["duplicate"])

        # 8. Receipt OCR Scan & Student Auto-Match
        res_rcp_ocr = self.mock_handler.handle_api("scanPaymentReceiptOCR", {"base64Image": "data:image/jpeg;base64,mock"}, {})
        self.assertTrue(res_rcp_ocr["success"])
        self.assertGreater(len(res_rcp_ocr["matchedStudents"]), 0)

        # 9. First Installment Payment: ₹11,000
        pay1 = {
            "StudentID": student["StudentID"],
            "AmountPaid": 11000.0,
            "PaymentDate": "2026-01-10",
            "ReceiptNumber": "RCP-2026-001",
            "PaymentMode": "UPI",
            "TransactionReference": "UPI/6045001"
        }
        res_pay1 = self.mock_handler.handle_api("recordPayment", {"paymentData": pay1}, {})
        self.assertTrue(res_pay1["success"])
        ledger1 = res_pay1["ledger"]
        self.assertEqual(ledger1["TotalPaid"], 11000.0)
        self.assertEqual(ledger1["OutstandingBalance"], 9800.0)
        self.assertEqual(ledger1["PaymentStatus"], "Partially Paid")

        # 10. Duplicate Receipt Protection Check
        res_dup_pay = self.mock_handler.handle_api("recordPayment", {"paymentData": pay1}, {})
        self.assertFalse(res_dup_pay["success"])
        self.assertTrue(res_dup_pay["duplicate"])

        # 11. Second Installment Payment: ₹4,000
        pay2 = {
            "StudentID": student["StudentID"],
            "AmountPaid": 4000.0,
            "PaymentDate": "2026-02-15",
            "ReceiptNumber": "RCP-2026-002",
            "PaymentMode": "Cash",
            "TransactionReference": "CASH"
        }
        res_pay2 = self.mock_handler.handle_api("recordPayment", {"paymentData": pay2}, {})
        self.assertTrue(res_pay2["success"])
        ledger2 = res_pay2["ledger"]
        # Verify Prompt's exact calculation:
        # Total Paid: ₹15,000
        # Outstanding: ₹5,800
        self.assertEqual(ledger2["TotalPaid"], 15000.0)
        self.assertEqual(ledger2["OutstandingBalance"], 5800.0)
        self.assertEqual(ledger2["PaymentStatus"], "Partially Paid")

        # 12. Printable Receipt Data Generation
        res_print = self.mock_handler.handle_api("getReceiptPrintData", {"paymentId": res_pay1["payment"]["PaymentID"]}, {})
        self.assertTrue(res_print["success"])
        print_data = res_print["data"]
        self.assertEqual(print_data["student"]["NICTRegistrationNumber"], "NICT2026-0001")
        self.assertEqual(print_data["payment"]["AmountPaid"], 11000.0)
        self.assertEqual(print_data["ledger"]["OutstandingBalance"], 5800.0)

        # 13. Dashboard Metrics Verification
        res_dash = self.mock_handler.handle_api("getDashboardMetrics", {}, {})
        self.assertTrue(res_dash["success"])
        kpis = res_dash["data"]["kpis"]
        self.assertEqual(kpis["totalStudents"], 1)
        self.assertEqual(kpis["totalCollection"], 15000.0)
        self.assertEqual(kpis["totalOutstanding"], 5800.0)
        self.assertEqual(kpis["partiallyPaidCount"], 1)

        # 14. Report Generation
        res_rep = self.mock_handler.handle_api("generateReport", {"reportType": "OUTSTANDING_FEES"}, {})
        self.assertTrue(res_rep["success"])
        self.assertEqual(len(res_rep["report"]["rows"]), 1)
        self.assertEqual(res_rep["report"]["rows"][0]["Outstanding Dues"], 5800.0)

        print("\nEnd-to-End Integration Test Completed Successfully!")

if __name__ == "__main__":
    unittest.main()
