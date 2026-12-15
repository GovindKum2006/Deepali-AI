"""Calculator endpoints with step-by-step history."""

from __future__ import annotations

import json
import uuid
from fastapi import APIRouter, HTTPException

from ..database import get_db, utc_now_iso
from ..models import CalculatorRequest
from ..services.calculator_service import (
    CalculationError,
    calculate_average,
    calculate_percentage,
    calculate_profit_loss,
    evaluate_expression,
)

router = APIRouter(prefix="/api/calculator", tags=["Calculator"])


@router.post("/solve")
def solve_calculation(payload: CalculatorRequest):
    try:
        if payload.kind == "expression":
            calc = evaluate_expression(payload.expression)
        elif payload.kind == "percentage":
            if payload.value_a is None or payload.value_b is None:
                raise CalculationError("Both Value A and Value B are required for percentage calculation.")
            calc = calculate_percentage(payload.percentage_mode, payload.value_a, payload.value_b)
        elif payload.kind == "average":
            if not payload.numbers:
                raise CalculationError("Provide a list of numbers to compute average.")
            calc = calculate_average(payload.numbers)
        elif payload.kind == "profit_loss":
            if payload.cost_price is None or payload.selling_price is None:
                raise CalculationError("Both Cost Price and Selling Price are required.")
            calc = calculate_profit_loss(payload.cost_price, payload.selling_price, payload.quantity)
        else:
            raise CalculationError(f"Unsupported calculation kind: {payload.kind}")
    except CalculationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    calc_id = uuid.uuid4().hex[:10]
    now = utc_now_iso()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO calculations (id, kind, expression, result, steps_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (calc_id, calc.kind, calc.expression, calc.result, json.dumps(calc.steps), now),
        )

    data = calc.to_dict()
    data["id"] = calc_id
    data["created_at"] = now
    return {"calculation": data}


@router.get("/history")
def get_calculator_history():
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM calculations ORDER BY created_at DESC LIMIT 25"
        ).fetchall()
    items = []
    for r in rows:
        d = dict(r)
        try:
            d["steps"] = json.loads(d.pop("steps_json") or "[]")
        except json.JSONDecodeError:
            d["steps"] = []
        items.append(d)
    return {"history": items}


@router.delete("/history")
def clear_calculator_history():
    with get_db() as conn:
        conn.execute("DELETE FROM calculations")
    return {"cleared": True}
