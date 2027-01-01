import assert from "node:assert/strict";
import test from "node:test";
import { formatDateKey, getCycleBounds, getCycleRange, getDueDate, getReplacementBounds, isStaleCycleId } from "../src/lib/cycle-utils";
import { planReminders } from "../src/lib/reminder-plan";

test("cycle bounds cross the year end", () => {
  const { startDate, endDate } = getCycleBounds(new Date(2027, 0, 1), 22);
  assert.equal(getCycleRange(startDate, endDate), "22 Dec 2026 - 21 Jan 2027");
});

test("every day of two years falls in exactly one cycle, for every start day", () => {
  for (let startDay = 1; startDay <= 28; startDay++) {
    let previousEnd: Date | null = null;
    for (let i = 0; i < 730; i++) {
      const date = new Date(2026, 0, 1 + i, 12);
      const { startDate, endDate } = getCycleBounds(date, startDay);
      assert.ok(startDate <= date && date <= endDate);
      if (previousEnd && endDate > previousEnd) assert.equal(startDate.getTime(), previousEnd.getTime() + 1);
      previousEnd = endDate;
    }
  }
});

test("only cycles from another billing day are stale", () => {
  assert.equal(isStaleCycleId("uid_card_2026-09-21", 22), true);
  assert.equal(isStaleCycleId("uid_card_2026-09-22", 22), false);
  assert.equal(isStaleCycleId("no-date", 22), false);
  assert.equal(formatDateKey(getReplacementBounds("uid_card_2026-09-21", 22)!.startDate), "2026-09-22");
});

test("due date is counted from statement close", () => {
  assert.equal(formatDateKey(getDueDate(new Date(2026, 11, 21), 18)), "2027-01-08");
});

const card = { id: "card", name: "Visa", cycleStartDay: 22 };
const now = new Date(2027, 0, 1, 9);

test("reminders are future, sorted, and cover upcoming cycles", () => {
  const plan = planReminders([card], new Set(), now);
  // 22 Nov - 21 Dec bill was generated 22 Dec, so its 10-day reminder is today at 10:00.
  assert.equal(plan[0].at.getTime(), new Date(2027, 0, 1, 10).getTime());
  assert.equal(formatDateKey(plan[1].at), "2027-01-19");
  assert.ok(plan.length > 15);
  plan.forEach((item, i) => assert.ok(item.at > now && (i === 0 || item.at >= plan[i - 1].at)));
});

test("due dates replace generic reminders and paid statements are skipped", () => {
  const withDue = { ...card, dueDays: 18 };
  const dates = planReminders([withDue], new Set(), now).map((item) => formatDateKey(item.at));
  assert.deepEqual(dates.slice(0, 3), ["2027-01-05", "2027-01-08", "2027-01-19"]);
  const paid = planReminders([withDue], new Set(["card_2026-11-22"]), now);
  assert.equal(formatDateKey(paid[0].at), "2027-01-19");
});
