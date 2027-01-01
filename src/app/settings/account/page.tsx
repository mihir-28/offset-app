"use client";

import { useState } from "react";
import { AlertTriangle, LogOut } from "lucide-react";
import { useAuth } from "../../../context/auth-context";
import { Button } from "../../../components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { BackTitle, Card, quietButton } from "../../../components/offset-ui";
import { cn } from "../../../lib/utils";

export default function AccountSettingsPage() {
  const { profile, logout, deleteAccount } = useAuth();
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleLogout = async () => {
    setLogoutLoading(true);
    try {
      await logout();
    } catch (err) {
      console.error("Logout error:", err);
      setLogoutLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteLoading(true);
    setDeleteError(null);

    try {
      await deleteAccount();
      setDeleteDialogOpen(false);
    } catch (err) {
      console.error("Account deletion error:", err);
      const error = err as { code?: string };
      setDeleteError(
        error.code === "auth/requires-recent-login"
          ? "Sign out, sign in again, then retry account deletion."
          : "Could not delete your account. Please try again."
      );
      setDeleteLoading(false);
    }
  };

  return (
    <div className="w-full max-w-xl space-y-5">
      <BackTitle href="/settings" title="Account" note="Your profile and sign-in." />

      <Card className="flex items-center gap-4">
        <div className="display grid size-16 shrink-0 place-items-center rounded-full bg-brand text-2xl text-ink uppercase">{profile?.name?.charAt(0) || "?"}</div>
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold">{profile?.name || "User"}</h2>
          <p className="truncate text-base text-soft">{profile?.email || "No email"}</p>
        </div>
      </Card>

      <button onClick={() => void handleLogout()} disabled={logoutLoading} className={cn(quietButton, "bg-card")}><LogOut className="size-5" /> {logoutLoading ? "Signing out..." : "Sign out"}</button>
      <button onClick={() => setDeleteDialogOpen(true)} className="flex h-12 w-full items-center justify-center text-base font-semibold text-bad">Delete account</button>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent showCloseButton={!deleteLoading} className="max-w-xl gap-5 rounded-2xl border-0 bg-card p-6 text-zinc-100 shadow-2xl">
          <DialogHeader className="gap-2">
            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-cream">
              <AlertTriangle className="h-5 w-5 text-bad" /> Delete account?
            </DialogTitle>
            <DialogDescription className="text-[15px] leading-relaxed text-zinc-400">
              This permanently deletes your profile, cards, purchases and bills. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteError && <p className="rounded-full border border-bad/20 bg-bad/10 p-3 text-[15px] text-bad">{deleteError}</p>}
          <DialogFooter className="-mx-6 -mb-6 border-0 bg-transparent p-5 pt-1 sm:flex-row">
            <DialogClose render={<Button variant="outline" />} disabled={deleteLoading} className="h-14 flex-1 rounded-full border-0 bg-raised text-base font-bold">Cancel</DialogClose>
            <Button onClick={handleDeleteAccount} disabled={deleteLoading} className="h-14 flex-1 rounded-full bg-bad text-base font-bold text-ink">
              {deleteLoading ? "Deleting..." : "Delete account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
