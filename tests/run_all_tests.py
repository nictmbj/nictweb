"""
Comprehensive Test Suite Runner for NICT STUDENT360
Executes unit tests and end-to-end integration tests
"""

import unittest
import sys
import os

TEST_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, TEST_DIR)

import test_fee_engine
import test_duplicate_prevention
import test_id_generator
import test_ocr_parser
import test_integration_flow

def run():
    loader = unittest.TestLoader()
    suite = unittest.TestSuite()

    suite.addTests(loader.loadTestsFromModule(test_fee_engine))
    suite.addTests(loader.loadTestsFromModule(test_duplicate_prevention))
    suite.addTests(loader.loadTestsFromModule(test_id_generator))
    suite.addTests(loader.loadTestsFromModule(test_ocr_parser))
    suite.addTests(loader.loadTestsFromModule(test_integration_flow))

    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)

    print("\n" + "="*60)
    print(f"NICT STUDENT360 TEST SUMMARY: Tests run: {result.testsRun}, Failures: {len(result.failures)}, Errors: {len(result.errors)}")
    print("="*60)

    if result.wasSuccessful():
        print("ALL TESTS PASSED! Backend, Fee Engine & Integration verified.")
        return 0
    else:
        print("TESTS FAILED.")
        return 1

if __name__ == "__main__":
    sys.exit(run())
