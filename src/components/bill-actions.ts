import { toast } from "sonner";
import type { Bill } from "../lib/bills";
import { updateCycle } from "../lib/db-helpers";
import { syncReminders } from "../lib/local-reminders";

type Changes = Parameters<typeof updateCycle>[1];

/** Saves a bill's paid or locked state, refreshes reminders, and offers undo. */
export async function changeBill(userId: string, bill: Bill, changes: Changes, message: string, undo?: Changes) {
  const save = async (next: Changes) => {
    await updateCycle(bill.id, next);
    syncReminders(userId).catch((error) => console.error("Reminder sync failed:", error));
  };
  const fail = (error: unknown) => {
    console.error("Bill update failed:", error);
    toast.error("Could not save. Check your connection and try again.");
  };
  try {
    await save(changes);
    toast.success(message, undo && { action: { label: "Undo", onClick: () => { save(undo).catch(fail); } } });
  } catch (error) {
    fail(error);
  }
}

export const markPaid = (userId: string, bill: Bill) =>
  changeBill(userId, bill, { paidAt: new Date().toISOString() }, "Bill marked as paid", { paidAt: undefined });
