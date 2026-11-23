"""
Unit Tests for Sequential NICT Registration Number & Student ID Generator
Verifies:
- Format: NICT2026-0001
- Sequential incrementation: NICT2026-0001 -> NICT2026-0002 -> NICT2026-0003
- Zero padding of 4 digits
"""

import unittest

def generate_next_registration_number(existing_records, year=2026):
    prefix = f"NICT{year}-"
    max_seq = 0

    for r in existing_records:
        reg = str(r.get("NICTRegistrationNumber", ""))
        if reg.startswith(prefix):
            try:
                num = int(reg[len(prefix):])
                if num > max_seq:
                    max_seq = num
            except ValueError:
                pass

    next_num = max_seq + 1
    return f"{prefix}{next_num:04d}"

def generate_student_id(existing_records, year=2026):
    next_num = len(existing_records) + 1
    return f"STU{year}{next_num:04d}"

class TestIDGenerator(unittest.TestCase):
    def test_first_registration_number(self):
        records = []
        reg_no = generate_next_registration_number(records, year=2026)
        self.assertEqual(reg_no, "NICT2026-0001")

    def test_sequential_registration_numbers(self):
        records = [
            {"NICTRegistrationNumber": "NICT2026-0001"},
            {"NICTRegistrationNumber": "NICT2026-0002"},
            {"NICTRegistrationNumber": "NICT2026-0003"}
        ]
        next_reg = generate_next_registration_number(records, year=2026)
        self.assertEqual(next_reg, "NICT2026-0004")

    def test_four_digit_padding(self):
        records = [{"NICTRegistrationNumber": "NICT2026-0099"}]
        next_reg = generate_next_registration_number(records, year=2026)
        self.assertEqual(next_reg, "NICT2026-0100")

    def test_student_id_format(self):
        records = [{}, {}]
        stu_id = generate_student_id(records, year=2026)
        self.assertEqual(stu_id, "STU20260003")

if __name__ == "__main__":
    unittest.main()
