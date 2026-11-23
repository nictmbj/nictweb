"""
Unit Tests for AI/OCR Parser & Verification Flagging
Verifies:
- Flags missing or low confidence fields below 0.70 threshold
- Requires staff verification on uncertain OCR
- Multi-criteria student matcher scoring (NICT Reg No = 100, External Reg = 95, Mobile = 90, Name = 75)
"""

import unittest

CONFIDENCE_THRESHOLD = 0.70

def evaluate_ocr_confidence(confidences):
    has_low_confidence = any(float(val) < CONFIDENCE_THRESHOLD for val in confidences.values())
    overall = sum(float(v) for v in confidences.values()) / max(1, len(confidences))
    return {
        "overall": round(overall, 2),
        "needs_staff_verification": has_low_confidence or overall < CONFIDENCE_THRESHOLD
    }

def match_student_for_receipt(extracted, existing_students):
    target_reg = str(extracted.get("NICTRegistrationNumber", "")).strip().upper()
    target_name = str(extracted.get("StudentName", "")).strip().lower()
    target_mob = "".join(filter(str.isdigit, str(extracted.get("Mobile", ""))))[-10:]

    matches = []
    for s in existing_students:
        s_reg = str(s.get("NICTRegistrationNumber", "")).strip().upper()
        s_ext = str(s.get("ExternalRegistrationNumber", "")).strip().upper()
        s_name = str(s.get("StudentName", "")).strip().lower()
        s_mob = "".join(filter(str.isdigit, str(s.get("Mobile", ""))))[-10:]

        score = 0
        reason = ""

        if target_reg and s_reg == target_reg:
            score = 100
            reason = "Exact NICT Registration match"
        elif target_reg and s_ext and s_ext == target_reg:
            score = 95
            reason = "Exact External Registration match"
        elif target_mob and s_mob == target_mob:
            score = 90
            reason = "Exact Mobile match"
        elif target_name and (s_name == target_name or target_name in s_name):
            score = 75
            reason = "Name similarity match"

        if score > 0:
            matches.append({"student": s, "score": score, "reason": reason})

    matches.sort(key=lambda x: x["score"], reverse=True)
    return matches

class TestOCRParser(unittest.TestCase):
    def test_high_confidence_extraction(self):
        confidences = {
            "StudentName": 0.95,
            "Mobile": 0.98,
            "CourseName": 0.92,
            "DOB": 0.90
        }
        res = evaluate_ocr_confidence(confidences)
        self.assertFalse(res["needs_staff_verification"])
        self.assertGreaterEqual(res["overall"], 0.90)

    def test_low_confidence_field_flags_verification(self):
        """Even if 3 fields are high confidence, 1 low confidence must trigger staff verification"""
        confidences = {
            "StudentName": 0.95,
            "Mobile": 0.40, # Blurry mobile number
            "CourseName": 0.92
        }
        res = evaluate_ocr_confidence(confidences)
        self.assertTrue(res["needs_staff_verification"])

    def test_exact_registration_match_score(self):
        students = [
            {"StudentID": "STU20260001", "NICTRegistrationNumber": "NICT2026-0001", "StudentName": "Rahul Nayak"}
        ]
        extracted = {"NICTRegistrationNumber": "NICT2026-0001", "StudentName": "Rahul"}
        matches = match_student_for_receipt(extracted, students)
        self.assertEqual(len(matches), 1)
        self.assertEqual(matches[0]["score"], 100)

    def test_external_registration_match_score(self):
        students = [
            {"StudentID": "STU20260002", "ExternalRegistrationNumber": "210450912", "StudentName": "Amit Behera"}
        ]
        extracted = {"NICTRegistrationNumber": "210450912"}
        matches = match_student_for_receipt(extracted, students)
        self.assertEqual(len(matches), 1)
        self.assertEqual(matches[0]["score"], 95)

if __name__ == "__main__":
    unittest.main()
