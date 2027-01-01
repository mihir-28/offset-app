// Run with `npm run test:emulator`. Talks only to the local Firestore emulator.
import assert from "node:assert/strict";
import test, { after } from "node:test";

process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "fake";
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "demo-offset";

test("changing the billing day rebuilds statements without losing data", async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, "Firestore emulator is required");
  // require, not import: the app modules load Firebase's CommonJS build, and both must share one copy.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const fs = require("firebase/firestore") as typeof import("firebase/firestore");
  const { db } = require("../src/lib/firebase") as typeof import("../src/lib/firebase");
  const h = require("../src/lib/db-helpers") as typeof import("../src/lib/db-helpers");
  /* eslint-enable @typescript-eslint/no-require-imports */
  const uid = `user-${Date.now()}`;
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
  fs.connectFirestoreEmulator(db, host, Number(port), { mockUserToken: { sub: uid } });
  after(() => fs.terminate(db));

  const load = async (cardId: string) => {
    const own = [fs.where("userId", "==", uid), fs.where("cardId", "==", cardId)];
    const cycles = await fs.getDocs(fs.query(fs.collection(db, "statementCycles"), ...own));
    const txs = await fs.getDocs(fs.query(fs.collection(db, "transactions"), ...own));
    return {
      cycles: await Promise.all(cycles.docs.map((d) => h.decryptStatementCycleDoc(d.data(), d.id))),
      txs: await Promise.all(txs.docs.map((d) => h.decryptTransactionDoc(d.data(), d.id))),
    };
  };
  const tx = (name: string, date: Date) => ({ transactionName: name, amount: 100, deposit: 25, owner: "Mine", transactionDate: date });

  const card = await h.createCard(uid, "Visa", 21);
  const other = await h.createCard(uid, "Other", 21);
  await h.addTransaction(uid, other.id, tx("other", new Date(2026, 8, 25)), 21);
  const edge = await h.addTransaction(uid, card.id, tx("edge", new Date(2026, 8, 21, 12)), 21);
  const mid = await h.addTransaction(uid, card.id, tx("mid", new Date(2026, 9, 5, 12)), 21);
  const september = `${uid}_${card.id}_2026-09-21`;
  await h.updateCycle(september, { status: "CLOSED", paidAt: "2026-10-25T00:00:00.000Z" });

  // Locked statements reject edits.
  await assert.rejects(h.addTransaction(uid, card.id, tx("late", new Date(2026, 9, 6)), 21), /closed/);

  await h.changeCycleStartDay(card, 22);
  const once = await load(card.id);
  assert.ok(once.cycles.every((cycle) => cycle.id.endsWith("-22")), "old cycles are gone");
  assert.deepEqual(once.txs.map((t) => [t.id, t.cycleId, t.amount, t.deposit]).sort(), [
    [edge, `${uid}_${card.id}_2026-08-22`, 100, 25],
    [mid, `${uid}_${card.id}_2026-09-22`, 100, 25],
  ].sort());
  const rebuilt = once.cycles.find((cycle) => cycle.id.endsWith("2026-09-22"))!;
  assert.equal(rebuilt.status, "CLOSED");
  assert.ok(rebuilt.paidAt);

  // The state left by 1.2.5: an emptied, locked old cycle beside an open current one.
  await h.updateCycle(rebuilt.id, { status: "OPEN", paidAt: undefined });
  await h.getOrCreateCycle(uid, card.id, new Date(2026, 9, 1), 21);
  await h.updateCycle(september, { status: "CLOSED" });
  await h.migrateCardsAndCycles(uid, ["Default"]);
  const repaired = await load(card.id);
  assert.equal(repaired.txs.length, 2);
  assert.ok(repaired.cycles.every((cycle) => cycle.id.endsWith("-22")));
  assert.equal(repaired.cycles.find((cycle) => cycle.id === rebuilt.id)!.status, "CLOSED");

  // Other cards are untouched, and a second run changes nothing.
  assert.deepEqual((await load(other.id)).cycles.map((cycle) => cycle.id), [`${uid}_${other.id}_2026-09-21`]);
  await h.migrateCardsAndCycles(uid, ["Default"]);
  assert.deepEqual((await load(card.id)).cycles.map((c) => c.id).sort(), repaired.cycles.map((c) => c.id).sort());

  // Reopen, delete, undo.
  await h.updateCycle(rebuilt.id, { status: "OPEN" });
  await h.deleteTransaction(mid);
  await h.restoreTransaction(mid);
  assert.equal((await load(card.id)).txs.find((t) => t.id === mid)!.deleted, false);
});
