"""
Unit Tests for Duplicate Prevention in NICT STUDENT360
Verifies:
- Duplicate receipt numbers are strictly rejected
- Duplicate transaction references (UPI/Bank) are rejected
- Duplicate student enrollments (same mobile or email) are flagged
"""

import unittest

def check_duplicate_payment(receipt_no, txn_ref, existing_payments):
    clean_rcp = str(receipt_no or "").strip().upper()
    clean_txn = str(txn_ref or "").strip().upper()

    for p in existing_payments:
        p_rcp = str(p.get("ReceiptNumber", "")).strip().upper()
        p_txn = str(p.get("TransactionReference", "")).strip().upper()

        if clean_rcp and p_rcp == clean_rcp:
            return {"is_duplicate": True, "reason": f"Receipt '{receipt_no}' already exists in payment {p.get('PaymentID')}"}

        if clean_txn and p_txn and clean_txn not in ["N/A", "CASH"] and p_txn == clean_txn:
            return {"is_duplicate": True, "reason": f"Transaction reference '{txn_ref}' already recorded in payment {p.get('PaymentID')}"}

    return {"is_duplicate": False}

def check_duplicate_student(mobile, email, existing_students):
    clean_mob = "".join(filter(str.isdigit, str(mobile or "")))[-10:]
    clean_em = str(email or "").strip().lower()

    for s in existing_students:
        s_mob = "".join(filter(str.isdigit, str(s.get("Mobile", ""))))[-10:]
        s_em = str(s.get("Email", "")).strip().lower()

        if clean_mob and s_mob == clean_mob:
            return {"is_duplicate": True, "field": "Mobile", "student": s.get("StudentName")}
        if clean_em and s_em == clean_em:
            return {"is_duplicate": True, "field": "Email", "student": s.get("StudentName")}

    return {"is_duplicate": False}

class TestDuplicatePrevention(unittest.TestCase):
    def setUp(self):
        self.payments = [
            {"PaymentID": "PAY20260001", "ReceiptNumber": "RCP-1001", "TransactionReference": "UPI/12345/6789"},
            {"PaymentID": "PAY20260002", "ReceiptNumber": "RCP-1002", "TransactionReference": "CASH"}
        ]
        self.students = [
            {"StudentID": "STU20260001", "StudentName": "Rahul Nayak", "Mobile": "9437123456", "Email": "rahul@nict.org"}
        ]

    def test_duplicate_receipt_rejection(self):
        res = check_duplicate_payment("RCP-1001", "NEW_TXN", self.payments)
        self.assertTrue(res["is_duplicate"])
        self.assertIn("RCP-1001", res["reason"])

    def test_duplicate_case_insensitive_receipt(self):
        res = check_duplicate_payment("rcp-1001", "NEW_TXN", self.payments)
        self.assertTrue(res["is_duplicate"])

    def test_unique_receipt_acceptance(self):
        res = check_duplicate_payment("RCP-1003", "NEW_TXN", self.payments)
        self.assertFalse(res["is_duplicate"])

    def test_duplicate_transaction_reference(self):
        res = check_duplicate_payment("RCP-9999", "UPI/12345/6789", self.payments)
        self.assertTrue(res["is_duplicate"])

    def test_cash_transaction_reference_allowed_repeatedly(self):
        # Multiple CASH payments shouldn't conflict on txn ref
        res = check_duplicate_payment("RCP-1003", "CASH", self.payments)
        self.assertFalse(res["is_duplicate"])

    def test_duplicate_student_mobile(self):
        res = check_duplicate_student("+91 9437123456", "another@email.com", self.students)
        self.assertTrue(res["is_duplicate"])
        self.assertEqual(res["field"], "Mobile")

    def test_duplicate_student_email(self):
        res = check_duplicate_student("9876543210", "RAHUL@NICT.ORG", self.students)
        self.assertTrue(res["is_duplicate"])
        self.assertEqual(res["field"], "Email")

if __name__ == "__main__":
    unittest.main()
