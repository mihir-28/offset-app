import assert from "node:assert/strict";
import test from "node:test";
import { evaluateAmountExpression } from "../src/lib/calculator";

test("sums follow the usual order and round to paise", () => {
  assert.equal(evaluateAmountExpression("1200+300*2"), 1800);
  assert.equal(evaluateAmountExpression("(100 + 50) * 2 - 10/4"), 297.5);
  assert.equal(evaluateAmountExpression("₹1,23,456.789"), 123456.79);
  assert.equal(evaluateAmountExpression("0.1+0.2"), 0.3);
  assert.equal(evaluateAmountExpression(""), 0);
});

test("anything that is not a sum is refused, never run", () => {
  for (const text of ["5/0", "2+", "(1", "1..2", "abc", "alert(1)", "1;2"]) {
    assert.throws(() => evaluateAmountExpression(text), undefined, text);
  }
});
