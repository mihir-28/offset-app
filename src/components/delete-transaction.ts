import { toast } from "sonner";
import { deleteTransaction, restoreTransaction } from "../lib/db-helpers";
import { confirmAction } from "./confirm-dialog";

/** Confirms, deletes, and offers undo. Returns true when the transaction was deleted. */
export async function confirmDeleteTransaction(transactionId: string): Promise<boolean> {
  const confirmed = await confirmAction({
    title: "Delete this purchase?",
    description: "It will be removed from its bill and totals.",
    confirmLabel: "Delete",
    destructive: true,
  });
  if (!confirmed) return false;
  try {
    await deleteTransaction(transactionId);
  } catch (error) {
    toast.error((error as { message?: string })?.message || "Could not delete. Try again.");
    return false;
  }
  toast.success("Purchase deleted", {
    action: {
      label: "Undo",
      onClick: () => {
        restoreTransaction(transactionId).catch((error) => {
          console.error("Restore failed:", error);
          toast.error("Could not restore it. Try again.");
        });
      },
    },
  });
  return true;
}
