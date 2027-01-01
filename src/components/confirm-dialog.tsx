"use client";

import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";

interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
}

type ConfirmRequest = ConfirmOptions & { resolve: (confirmed: boolean) => void };

let showRequest: ((request: ConfirmRequest) => void) | null = null;

/** In-app replacement for window.confirm. Needs <ConfirmHost /> mounted once. */
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    if (showRequest) showRequest({ ...options, resolve });
    else resolve(false);
  });
}

export function ConfirmHost() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    showRequest = (next) => {
      setRequest(next);
      setOpen(true);
    };
    return () => { showRequest = null; };
  }, []);

  const finish = (confirmed: boolean) => {
    request?.resolve(confirmed);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) finish(false); }}>
      <DialogContent showCloseButton={false} className="max-w-md gap-5 rounded-2xl border border-zinc-800 bg-[#111113] p-6 text-zinc-100 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-white">{request?.title}</DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-zinc-400">{request?.description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="-mx-6 -mb-6 border-zinc-800 bg-zinc-900/50 p-4">
          <Button variant="outline" onClick={() => finish(false)} className="h-10 border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-800">Cancel</Button>
          <Button onClick={() => finish(true)} className={request?.destructive ? "h-10 bg-red-500 text-white hover:bg-red-600" : "h-10 bg-blue-500 text-black hover:bg-blue-600"}>{request?.confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
