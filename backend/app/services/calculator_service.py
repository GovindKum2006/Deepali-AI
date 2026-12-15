"""Deterministic, safe mathematical calculation engine with step-by-step explanations."""

from __future__ import annotations

import ast
import math
import operator
import re
from collections import Counter
from dataclasses import dataclass
from typing import Any

SAFE_FUNCTIONS: dict[str, Any] = {
    "sqrt": math.sqrt,
    "sin": lambda x: math.sin(math.radians(x)),
    "cos": lambda x: math.cos(math.radians(x)),
    "tan": lambda x: math.tan(math.radians(x)),
    "log": math.log,
    "log10": math.log10,
    "exp": math.exp,
    "abs": abs,
    "round": round,
    "floor": math.floor,
    "ceil": math.ceil,
    "factorial": lambda n: math.factorial(int(n)),
}

SAFE_CONSTANTS: dict[str, float] = {
    "pi": math.pi,
    "e": math.e,
}

BINARY_OPS: dict[type[ast.operator], tuple[str, Any]] = {
    ast.Add: ("+", operator.add),
    ast.Sub: ("-", operator.sub),
    ast.Mult: ("*", operator.mul),
    ast.Div: ("/", operator.truediv),
    ast.FloorDiv: ("//", operator.floordiv),
    ast.Mod: ("%", operator.mod),
    ast.Pow: ("^", operator.pow),
}


class CalculationError(ValueError):
    """Raised when an expression or calculation input is invalid."""


@dataclass
class CalculationResult:
    kind: str
    expression: str
    result: str
    numeric_result: float | None
    formula: str
    steps: list[str]

    def to_dict(self) -> dict[str, Any]:
        return {
            "kind": self.kind,
            "expression": self.expression,
            "result": self.result,
            "numeric_result": self.numeric_result,
            "formula": self.formula,
            "steps": self.steps,
        }


def _fmt(num: float | int) -> str:
    if isinstance(num, int):
        return str(num)
    if math.isfinite(num) and abs(num - round(num)) < 1e-10:
        return str(int(round(num)))
    return f"{num:,.6f}".rstrip("0").rstrip(".")


def evaluate_expression(expression: str) -> CalculationResult:
    raw = expression.strip()
    if not raw:
        raise CalculationError("Please enter a mathematical expression.")

    # Normalize common symbols (×, ÷, ^, implicit % like 20% -> (20/100))
    normalized = (
        raw.replace("×", "*")
        .replace("÷", "/")
        .replace("−", "-")
        .replace("^", "**")
    )
    normalized = re.sub(r"(\d+(?:\.\d+)?)\s*%", r"(\1/100)", normalized)

    try:
        tree = ast.parse(normalized, mode="eval")
    except SyntaxError as exc:
        raise CalculationError(f"Invalid mathematical syntax: {exc.msg}") from exc

    steps: list[str] = [f"Parsed expression: {raw}"]
    value = _eval_ast_node(tree.body, steps)

    if not isinstance(value, (int, float)) or not math.isfinite(value):
        raise CalculationError("Result is not a finite real number.")

    formatted = _fmt(value)
    steps.append(f"Final Answer = {formatted}")
    return CalculationResult(
        kind="expression",
        expression=raw,
        result=formatted,
        numeric_result=float(value),
        formula="Standard Order of Operations (BODMAS / PEMDAS)",
        steps=steps,
    )


def _eval_ast_node(node: ast.AST, steps: list[str]) -> float:
    if isinstance(node, ast.Constant):
        if isinstance(node.value, (int, float)):
            return float(node.value)
        raise CalculationError(f"Unsupported constant: {node.value!r}")

    if isinstance(node, ast.Name):
        name = node.id.lower()
        if name in SAFE_CONSTANTS:
            val = SAFE_CONSTANTS[name]
            steps.append(f"Substitute constant {name} ≈ {_fmt(val)}")
            return val
        raise CalculationError(f"Unknown symbol '{node.id}'.")

    if isinstance(node, ast.UnaryOp):
        operand = _eval_ast_node(node.operand, steps)
        if isinstance(node.op, ast.UAdd):
            return +operand
        if isinstance(node.op, ast.USub):
            val = -operand
            steps.append(f"Apply negation: -({_fmt(operand)}) = {_fmt(val)}")
            return val
        raise CalculationError("Unsupported unary operation.")

    if isinstance(node, ast.BinOp):
        op_info = BINARY_OPS.get(type(node.op))
        if not op_info:
            raise CalculationError("Unsupported binary operator.")
        symbol, fn = op_info
        left = _eval_ast_node(node.left, steps)
        right = _eval_ast_node(node.right, steps)
        if isinstance(node.op, (ast.Div, ast.FloorDiv, ast.Mod)) and right == 0:
            raise CalculationError("Division by zero is undefined.")
        if isinstance(node.op, ast.Pow) and abs(right) > 1000:
            raise CalculationError("Exponent is too large to compute safely.")
        val = float(fn(left, right))
        steps.append(f"Compute {_fmt(left)} {symbol} {_fmt(right)} = {_fmt(val)}")
        return val

    if isinstance(node, ast.Call):
        if not isinstance(node.func, ast.Name):
            raise CalculationError("Unsupported function call.")
        fname = node.func.id.lower()
        if fname not in SAFE_FUNCTIONS:
            raise CalculationError(f"Function '{fname}' is not supported.")
        args = [_eval_ast_node(arg, steps) for arg in node.args]
        try:
            val = float(SAFE_FUNCTIONS[fname](*args))
        except Exception as exc:
            raise CalculationError(f"Error evaluating {fname}(): {exc}") from exc
        arg_str = ", ".join(_fmt(a) for a in args)
        steps.append(f"Evaluate {fname}({arg_str}) = {_fmt(val)}")
        return val

    raise CalculationError("Unsupported expression structure.")


def calculate_percentage(mode: str, value_a: float, value_b: float) -> CalculationResult:
    if mode == "percent_of":
        res = (value_a / 100.0) * value_b
        expr = f"{_fmt(value_a)}% of {_fmt(value_b)}"
        formula = "(Percentage / 100) × Base Value"
        steps = [
            f"Identify percentage = {_fmt(value_a)}% and base value = {_fmt(value_b)}",
            f"Convert percentage to decimal: {_fmt(value_a)} / 100 = {_fmt(value_a / 100)}",
            f"Multiply by base value: {_fmt(value_a / 100)} × {_fmt(value_b)} = {_fmt(res)}",
        ]
        return CalculationResult("percentage", expr, _fmt(res), res, formula, steps)

    if mode == "what_percent":
        if value_b == 0:
            raise CalculationError("Total value (denominator) cannot be zero.")
        res = (value_a / value_b) * 100.0
        expr = f"{_fmt(value_a)} is what % of {_fmt(value_b)}"
        formula = "(Part / Whole) × 100%"
        steps = [
            f"Divide part by whole: {_fmt(value_a)} / {_fmt(value_b)} = {_fmt(value_a / value_b)}",
            f"Multiply by 100: {_fmt(value_a / value_b)} × 100 = {_fmt(res)}%",
        ]
        return CalculationResult("percentage", expr, f"{_fmt(res)}%", res, formula, steps)

    if mode == "increase_by":
        delta = (value_b / 100.0) * value_a
        res = value_a + delta
        expr = f"Increase {_fmt(value_a)} by {_fmt(value_b)}%"
        formula = "Original + (Original × Rate / 100)"
        steps = [
            f"Calculate {_fmt(value_b)}% of {_fmt(value_a)}: ({_fmt(value_b)} / 100) × {_fmt(value_a)} = {_fmt(delta)}",
            f"Add increase to original: {_fmt(value_a)} + {_fmt(delta)} = {_fmt(res)}",
        ]
        return CalculationResult("percentage", expr, _fmt(res), res, formula, steps)

    if mode == "decrease_by":
        delta = (value_b / 100.0) * value_a
        res = value_a - delta
        expr = f"Decrease {_fmt(value_a)} by {_fmt(value_b)}%"
        formula = "Original - (Original × Rate / 100)"
        steps = [
            f"Calculate {_fmt(value_b)}% of {_fmt(value_a)}: ({_fmt(value_b)} / 100) × {_fmt(value_a)} = {_fmt(delta)}",
            f"Subtract decrease from original: {_fmt(value_a)} - {_fmt(delta)} = {_fmt(res)}",
        ]
        return CalculationResult("percentage", expr, _fmt(res), res, formula, steps)

    raise CalculationError(f"Unsupported percentage mode: {mode}")


def calculate_average(numbers: list[float]) -> CalculationResult:
    if not numbers:
        raise CalculationError("Provide at least one number to calculate average.")

    n = len(numbers)
    total = sum(numbers)
    mean = total / n
    sorted_nums = sorted(numbers)
    mid = n // 2
    if n % 2 == 1:
        median = sorted_nums[mid]
    else:
        median = (sorted_nums[mid - 1] + sorted_nums[mid]) / 2.0

    counts = Counter(numbers)
    max_freq = max(counts.values())
    modes = [k for k, v in counts.items() if v == max_freq]
    mode_str = "No unique mode" if max_freq == 1 and n > 1 else ", ".join(_fmt(m) for m in modes)

    variance = sum((x - mean) ** 2 for x in numbers) / n
    std_dev = math.sqrt(variance)

    nums_str = ", ".join(_fmt(x) for x in numbers)
    steps = [
        f"Dataset ({n} values): [{nums_str}]",
        f"Sum of all values = {' + '.join(_fmt(x) for x in numbers)} = {_fmt(total)}",
        f"Mean (Average) = Sum / Count = {_fmt(total)} / {n} = {_fmt(mean)}",
        f"Sorted dataset = [{', '.join(_fmt(x) for x in sorted_nums)}] → Median = {_fmt(median)}",
        f"Mode = {mode_str}",
        f"Range = Max - Min = {_fmt(sorted_nums[-1])} - {_fmt(sorted_nums[0])} = {_fmt(sorted_nums[-1] - sorted_nums[0])}",
        f"Population Standard Deviation = {_fmt(std_dev)}",
    ]
    return CalculationResult(
        kind="average",
        expression=f"Average of [{nums_str}]",
        result=f"Mean: {_fmt(mean)} | Median: {_fmt(median)}",
        numeric_result=mean,
        formula="Mean = (Σ xᵢ) / n",
        steps=steps,
    )


def calculate_profit_loss(cost_price: float, selling_price: float, quantity: float = 1.0) -> CalculationResult:
    if cost_price <= 0:
        raise CalculationError("Cost Price (CP) must be greater than 0.")
    if selling_price < 0:
        raise CalculationError("Selling Price (SP) cannot be negative.")

    total_cp = cost_price * quantity
    total_sp = selling_price * quantity
    diff = total_sp - total_cp

    if diff > 0:
        status = "Profit"
        pct = (diff / total_cp) * 100.0
        margin = (diff / total_sp) * 100.0 if total_sp > 0 else 0.0
        formula = "Profit = SP - CP | Profit % = (Profit / CP) × 100"
        steps = [
            f"Cost Price (CP) = {_fmt(cost_price)} × {_fmt(quantity)} = {_fmt(total_cp)}",
            f"Selling Price (SP) = {_fmt(selling_price)} × {_fmt(quantity)} = {_fmt(total_sp)}",
            f"Since SP > CP, there is a Profit = {_fmt(total_sp)} - {_fmt(total_cp)} = {_fmt(diff)}",
            f"Profit % (Markup on CP) = ({_fmt(diff)} / {_fmt(total_cp)}) × 100 = {_fmt(pct)}%",
            f"Net Profit Margin (on SP) = ({_fmt(diff)} / {_fmt(total_sp)}) × 100 = {_fmt(margin)}%",
        ]
        result_str = f"Profit: {_fmt(diff)} ({_fmt(pct)}%)"
    elif diff < 0:
        status = "Loss"
        loss = abs(diff)
        pct = (loss / total_cp) * 100.0
        formula = "Loss = CP - SP | Loss % = (Loss / CP) × 100"
        steps = [
            f"Cost Price (CP) = {_fmt(cost_price)} × {_fmt(quantity)} = {_fmt(total_cp)}",
            f"Selling Price (SP) = {_fmt(selling_price)} × {_fmt(quantity)} = {_fmt(total_sp)}",
            f"Since CP > SP, there is a Loss = {_fmt(total_cp)} - {_fmt(total_sp)} = {_fmt(loss)}",
            f"Loss % = ({_fmt(loss)} / {_fmt(total_cp)}) × 100 = {_fmt(pct)}%",
        ]
        result_str = f"Loss: {_fmt(loss)} ({_fmt(pct)}%)"
    else:
        status = "Break-even"
        formula = "SP = CP → No Profit, No Loss"
        steps = [
            f"Cost Price (CP) = {_fmt(total_cp)} and Selling Price (SP) = {_fmt(total_sp)}",
            "Since SP equals CP, Profit/Loss = 0 (0%)",
        ]
        result_str = "Break-even: 0 (0%)"

    return CalculationResult(
        kind="profit_loss",
        expression=f"CP={_fmt(cost_price)}, SP={_fmt(selling_price)}, Qty={_fmt(quantity)} ({status})",
        result=result_str,
        numeric_result=diff,
        formula=formula,
        steps=steps,
    )


def try_natural_calculation(text: str) -> CalculationResult | None:
    """Detect common natural-language math/percentage/average/profit-loss queries in chat."""
    q = text.strip()
    lower = q.lower()

    # 1. Profit / Loss pattern: "cp 500 sp 650" or "cost price 500 selling price 650"
    cp_match = re.search(r"(?:cost\s*price|cp)\s*[:=]?\s*(\d+(?:\.\d+)?)", lower)
    sp_match = re.search(r"(?:selling\s*price|sp)\s*[:=]?\s*(\d+(?:\.\d+)?)", lower)
    if cp_match and sp_match:
        return calculate_profit_loss(float(cp_match.group(1)), float(sp_match.group(1)))

    # 2. Percentage pattern: "25% of 480"
    pct_of = re.search(r"(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)", lower)
    if pct_of:
        return calculate_percentage("percent_of", float(pct_of.group(1)), float(pct_of.group(2)))

    # 3. Average pattern: "average of 10, 20, 30" or "avg 10 20 30"
    avg_match = re.search(r"(?:average|mean|avg)\s*(?:of)?\s*[:=]?\s*([\d.,\s]+)$", lower)
    if avg_match:
        raw_nums = re.findall(r"-?\d+(?:\.\d+)?", avg_match.group(1))
        if len(raw_nums) >= 2:
            return calculate_average([float(x) for x in raw_nums])

    # 4. Direct math expression with optional prefix "calculate", "solve", "eval", "="
    cleaned = re.sub(r"^(?:calculate|compute|solve|evaluate|what is|kitna hoga)\s+", "", lower).strip(" ?=")
    if re.fullmatch(r"[\d\s+\-*/().%^×÷]+", cleaned) and any(op in cleaned for op in "+-*/^×÷%"):
        try:
            return evaluate_expression(cleaned)
        except CalculationError:
            return None

    return None
