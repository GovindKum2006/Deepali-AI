"""Unit and integration tests for Deepali AI backend services and database."""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import init_db
from app.services.calculator_service import (
    CalculationError,
    calculate_average,
    calculate_percentage,
    calculate_profit_loss,
    evaluate_expression,
    try_natural_calculation,
)
from app.services.pdf_service import generate_pdf_report


class TestCalculatorService(unittest.TestCase):
    def test_expression_bodmas(self):
        res = evaluate_expression("(12 + 8) * 3 - 10 / 2")
        self.assertEqual(res.result, "55")
        self.assertTrue(len(res.steps) >= 4)

    def test_percentage_modes(self):
        r1 = calculate_percentage("percent_of", 15, 200)
        self.assertEqual(r1.result, "30")
        r2 = calculate_percentage("what_percent", 45, 90)
        self.assertEqual(r2.result, "50%")
        r3 = calculate_percentage("increase_by", 100, 20)
        self.assertEqual(r3.result, "120")

    def test_average(self):
        r = calculate_average([10, 20, 30, 40])
        self.assertIn("Mean: 25", r.result)
        self.assertIn("Median: 25", r.result)

    def test_profit_and_loss(self):
        profit = calculate_profit_loss(500, 625, 2)
        self.assertIn("Profit: 250", profit.result)
        self.assertIn("25%", profit.result)
        loss = calculate_profit_loss(400, 320, 1)
        self.assertIn("Loss: 80", loss.result)
        self.assertIn("20%", loss.result)

    def test_natural_calculation_detection(self):
        r = try_natural_calculation("25% of 480")
        self.assertIsNotNone(r)
        self.assertEqual(r.result, "120")

    def test_division_by_zero_raises(self):
        with self.assertRaises(CalculationError):
            evaluate_expression("10 / 0")


class TestDatabaseAndPDF(unittest.TestCase):
    def test_init_db_and_pdf_generation(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            init_db(tmp_path / "test.db")
            self.assertTrue((tmp_path / "test.db").exists())

            pdf_path = tmp_path / "sample.pdf"
            generate_pdf_report(
                output_path=pdf_path,
                title="Deepali AI B.Tech Test Report",
                report_type="Project Documentation",
                topic="Modular FastAPI Architecture",
                author="Test Suite",
                language="English",
                markdown_content=(
                    "# Overview\n\nDeepali AI is a personal assistant.\n\n"
                    "## Features\n- Voice Input\n- Calculator\n- PDF Export\n\n"
                    "```python\nprint('Hello Deepali')\n```\n"
                ),
                sources=[
                    {
                        "title": "FastAPI",
                        "url": "https://fastapi.tiangolo.com/",
                        "provider": "Docs",
                    }
                ],
            )
            self.assertTrue(pdf_path.exists())
            self.assertGreater(pdf_path.stat().st_size, 1500)


if __name__ == "__main__":
    unittest.main()
