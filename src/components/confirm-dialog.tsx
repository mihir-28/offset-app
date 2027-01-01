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
      <DialogContent showCloseButton={false} className="max-w-xl gap-5 rounded-[28px] border-0 bg-card p-6 text-zinc-100 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-cream">{request?.title}</DialogTitle>
          <DialogDescription className="text-[15px] leading-relaxed text-zinc-400">{request?.description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="-mx-6 -mb-6 border-0 bg-transparent p-5 pt-1">
          <Button variant="outline" onClick={() => finish(false)} className="flex-1 rounded-full text-base font-bold h-14 border-0 bg-raised text-zinc-200 hover:bg-zinc-800">Cancel</Button>
          <Button onClick={() => finish(true)} className={request?.destructive ? "flex-1 rounded-full text-base font-bold h-14 bg-bad text-cream hover:bg-bad" : "flex-1 rounded-full text-base font-bold h-14 bg-brand text-black hover:bg-brand/90"}>{request?.confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
