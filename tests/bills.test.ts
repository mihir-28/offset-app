import assert from "node:assert/strict";
import test from "node:test";
import { buildBills, describeBucket, getBillStatus, groupByBucket, needsPayment } from "../src/lib/bills";
import type { StatementCycleData, TransactionData } from "../src/lib/db-helpers";
import { formatMoney } from "../src/lib/utils";

const card = { id: "c", userId: "u", name: "Visa", cycleStartDay: 22, dueDays: 18 };
const now = new Date(2027, 0, 1, 12);
const tx = (name: string, amount: number, deposit: number, owner: string, date: Date, key: string): TransactionData =>
  ({ id: name, userId: "u", cardId: "c", cycleId: `u_c_${key}`, transactionName: name, amount, deposit, owner, transactionDate: date });
const cycle = (key: string, start: Date, end: Date, extra: Partial<StatementCycleData> = {}): StatementCycleData =>
  ({ id: `u_c_${key}`, userId: "u", cardId: "c", startDate: start, endDate: end, title: "", year: 2026, status: "OPEN", ...extra });
const november = cycle("2026-11-22", new Date(2026, 10, 22), new Date(2026, 11, 21, 23, 59));
const hotel = tx("Hotel", 4727, 0, "Home", new Date(2026, 11, 3), "2026-11-22");

test("the current bill exists before anything is saved", () => {
  const [bill, ...rest] = buildBills(card, [], [], now);
  assert.equal(rest.length, 0);
  assert.equal(bill.isCurrent, true);
  assert.equal(bill.id, "u_c_2026-12-22");
  assert.equal(bill.left, 0);
});

test("purchases without a saved cycle still get a bill, so no money goes missing", () => {
  const bills = buildBills(card, [], [hotel], now);
  assert.equal(bills.reduce((sum, bill) => sum + bill.spent, 0), 4727);
  assert.ok(needsPayment(bills[1]));
});

test("status follows the due date, payment and lock", () => {
  const status = (extra: Partial<StatementCycleData>, at: Date) => getBillStatus(buildBills(card, [{ ...november, ...extra }], [hotel], at).find((b) => b.id === november.id)!, at);
  assert.deepEqual(status({}, now), { label: "7 days left", tone: "due" });
  assert.equal(status({}, new Date(2027, 0, 8, 9)).label, "Due today");
  assert.equal(status({}, new Date(2027, 0, 9, 9)).tone, "bad");
  assert.equal(status({ paidAt: "2027-01-01T05:00:00.000Z" }, now).tone, "good");
  assert.equal(status({ status: "CLOSED" }, now).label, "Locked");
});

test("buckets keep old names that still have purchases", () => {
  const rows = groupByBucket([hotel, tx("Trip", 100, 130, "Old", now, "2026-12-22")], ["Home", "Mine"]);
  assert.deepEqual(rows.map((row) => [row.name, row.left]), [["Home", 4727], ["Mine", 0], ["Old", -30]]);
});

test("a shared bucket lists only its own purchases", () => {
  const bill = buildBills(card, [november], [hotel, tx("Secret", 999, 0, "Mine", new Date(2026, 11, 4), "2026-11-22")], now).find((b) => b.id === november.id)!;
  const text = describeBucket(bill, "Home");
  assert.match(text, /Hotel, 3 Dec: ₹4,727/);
  assert.match(text, /Left to pay back: ₹4,727/);
  assert.doesNotMatch(text, /Secret/);
});

test("money is rounded, grouped the Indian way, and shows paise only when needed", () => {
  assert.equal(formatMoney(134134.78), "₹1,34,134.78");
  assert.equal(formatMoney(73.13000000000011), "₹73.13");
  assert.equal(formatMoney(5900), "₹5,900");
  assert.equal(formatMoney(-500), "-₹500");
});
