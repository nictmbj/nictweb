"""
Unit Tests for NICT STUDENT360 Fee Calculation Engine
Verifies:
- Net Payable = Total Course Fee - Approved Discount
- Total Paid = Sum of all verified payment transactions
- Outstanding Balance = Net Payable - Total Paid
- Payment Status: Unpaid, Partially Paid, Fully Paid, Overpaid
- Specific Prompt Example:
  O Level Fee: ₹20,800
  First Payment: ₹11,000
  Second Payment: ₹4,000
  Total Paid: ₹15,000
  Outstanding: ₹5,800
"""

import unittest

def calculate_fee_ledger(total_course_fee, discount, payment_transactions):
    net_payable = max(0.0, float(total_course_fee) - float(discount))
    total_paid = sum(float(p.get("amount", 0)) for p in payment_transactions if p.get("verified", True))
    outstanding = round(net_payable - total_paid, 2)

    if total_paid <= 0:
        status = "Unpaid"
    elif outstanding == 0:
        status = "Fully Paid"
    elif outstanding > 0 and total_paid > 0:
        status = "Partially Paid"
    elif outstanding < 0:
        status = "Overpaid"
    else:
        status = "Unpaid"

    return {
        "net_payable": net_payable,
        "total_paid": total_paid,
        "outstanding": outstanding,
        "status": status
    }

class TestFeeEngine(unittest.TestCase):
    def test_prompt_o_level_installment_example(self):
        """Test prompt's explicit example: ₹20,800 fee, ₹11,000 + ₹4,000 => ₹15,000 paid, ₹5,800 outstanding"""
        course_fee = 20800.0
        discount = 0.0
        transactions = [
            {"amount": 11000.0, "verified": True},
            {"amount": 4000.0, "verified": True}
        ]

        result = calculate_fee_ledger(course_fee, discount, transactions)

        self.assertEqual(result["net_payable"], 20800.0)
        self.assertEqual(result["total_paid"], 15000.0)
        self.assertEqual(result["outstanding"], 5800.0)
        self.assertEqual(result["status"], "Partially Paid")

    def test_unpaid_status(self):
        course_fee = 9000.0 # OS-CIT A
        result = calculate_fee_ledger(course_fee, 0, [])
        self.assertEqual(result["total_paid"], 0.0)
        self.assertEqual(result["outstanding"], 9000.0)
        self.assertEqual(result["status"], "Unpaid")

    def test_fully_paid_status(self):
        course_fee = 4000.0 # OS-CIT
        discount = 500.0
        transactions = [
            {"amount": 3500.0, "verified": True}
        ]
        result = calculate_fee_ledger(course_fee, discount, transactions)
        self.assertEqual(result["net_payable"], 3500.0)
        self.assertEqual(result["total_paid"], 3500.0)
        self.assertEqual(result["outstanding"], 0.0)
        self.assertEqual(result["status"], "Fully Paid")

    def test_overpaid_status(self):
        course_fee = 5000.0
        transactions = [
            {"amount": 6000.0, "verified": True}
        ]
        result = calculate_fee_ledger(course_fee, 0, transactions)
        self.assertEqual(result["outstanding"], -1000.0)
        self.assertEqual(result["status"], "Overpaid")

    def test_unverified_transaction_exclusion(self):
        """Never count unverified or rejected receipts as paid"""
        course_fee = 10000.0
        transactions = [
            {"amount": 3000.0, "verified": True},
            {"amount": 2000.0, "verified": False} # Unverified receipt
        ]
        result = calculate_fee_ledger(course_fee, 0, transactions)
        self.assertEqual(result["total_paid"], 3000.0)
        self.assertEqual(result["outstanding"], 7000.0)

if __name__ == "__main__":
    unittest.main()
