import { toast } from "sonner";
import { deleteTransaction, restoreTransaction } from "../lib/db-helpers";
import { confirmAction } from "./confirm-dialog";

/** Confirms, deletes, and offers undo. Returns true when the transaction was deleted. */
export async function confirmDeleteTransaction(transactionId: string): Promise<boolean> {
  const confirmed = await confirmAction({
    title: "Delete transaction?",
    description: "It will be removed from its statement and totals.",
    confirmLabel: "Delete",
    destructive: true,
  });
  if (!confirmed) return false;
  try {
    await deleteTransaction(transactionId);
  } catch (error) {
    toast.error((error as { message?: string })?.message || "Failed to delete transaction.");
    return false;
  }
  toast.success("Transaction deleted", {
    action: {
      label: "Undo",
      onClick: () => {
        restoreTransaction(transactionId).catch((error) => {
          console.error("Restore failed:", error);
          toast.error("Could not restore the transaction.");
        });
      },
    },
  });
  return true;
}
