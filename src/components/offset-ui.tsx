"use client";

import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { cn, formatMoney, shortMonth } from "../lib/utils";
import { getBucketColor } from "../lib/bucket-colors";
import type { Bill, BucketTotals, Tone } from "../lib/bills";
import { useBills } from "../context/bills-context";

const TONES: Record<Tone, string> = {
  brand: "bg-brand/15 text-brand",
  good: "bg-good/15 text-good",
  due: "bg-due/15 text-due",
  bad: "bg-bad/15 text-bad",
  muted: "bg-line/60 text-soft",
};

export const TONE_TEXT: Record<Tone, string> = { brand: "text-brand", good: "text-good", due: "text-due", bad: "text-bad", muted: "text-soft" };

export const primaryButton = "flex h-14 w-full items-center justify-center gap-2 rounded-full bg-cream px-6 text-[17px] font-bold text-ink transition active:scale-[0.98] disabled:opacity-50";
export const quietButton = "flex h-14 w-full items-center justify-center gap-2 rounded-full bg-raised px-6 text-[17px] font-semibold text-cream transition active:scale-[0.98] disabled:opacity-50";
export const roundButton = "grid size-12 shrink-0 place-items-center rounded-full bg-card text-cream transition active:scale-95 hover:bg-raised";

export function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-[28px] bg-card p-[22px]", className)} {...props} />;
}

export function Tag({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={cn("shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold", TONES[tone])}>{children}</span>;
}

/** Big amount that steps down in size so long totals never wrap or get cut. */
export function BigMoney({ value, className }: { value: number; className?: string }) {
  const text = formatMoney(value);
  const size = text.length <= 7 ? "text-[58px]" : text.length <= 9 ? "text-[46px]" : text.length <= 11 ? "text-[38px]" : "text-[30px]";
  return <p className={cn("display whitespace-nowrap", size, className)}>{text}</p>;
}

/** Spent (amber) and paid back (cream), like the two halves of the logo. */
export function Ring({ spent, back, size, children }: { spent: number; back: number; size: number; children?: React.ReactNode }) {
  const width = size * 0.155;
  const radius = (size - width) / 2;
  const around = 2 * Math.PI * radius;
  const share = spent > 0 ? Math.min(1, Math.max(0, back / spent)) : 0;
  const gap = share > 0 && share < 1 ? width * 0.32 : 0;
  const arc = (from: number, part: number, color: string) => part > 0 && (
    <circle
      cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={width}
      strokeDasharray={`${Math.max(1, part * around - gap)} ${around}`} strokeDashoffset={-from * around}
      className="transition-[stroke-dasharray,stroke-dashoffset] duration-700"
    />
  );
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        {spent <= 0 && <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#3A342B" strokeWidth={width} />}
        {spent > 0 && arc(0, 1 - share, "#FFB020")}
        {spent > 0 && arc(1 - share, share, "#FFF4DF")}
      </svg>
      {children && <div className="absolute inset-0 grid place-content-center text-center">{children}</div>}
    </div>
  );
}

export function BucketRow({ bucket, action }: { bucket: BucketTotals; action?: React.ReactNode }) {
  const color = getBucketColor(bucket.name);
  const part = bucket.spent > 0 ? Math.min(100, Math.max(0, (bucket.left / bucket.spent) * 100)) : 0;
  return (
    <div>
      <div className="flex items-center gap-2.5">
        <span className="size-[11px] shrink-0 rounded-full" style={{ background: color }} />
        <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{bucket.name}</span>
        <span className="money text-xl font-bold">{formatMoney(bucket.left)}</span>
        {action}
      </div>
      <div className="mt-2.5 mb-2 h-2.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${part}%`, background: color }} />
      </div>
      <p className="text-sm text-soft">{bucket.spent > 0 ? <>of {formatMoney(bucket.spent)} spent{bucket.back > 0 && <>, {formatMoney(bucket.back)} paid back</>}</> : "Nothing spent yet"}</p>
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      <h1 className="display text-[40px]">{title}</h1>
      {children}
    </div>
  );
}

export function BackTitle({ href, title, note }: { href: string; title: string; note?: string }) {
  return (
    <div className="space-y-5">
      <Link href={href} aria-label="Back" className={roundButton}><ArrowLeft className="size-[22px]" /></Link>
      <div>
        <h1 className="display text-[34px]">{title}</h1>
        {note && <p className="mt-2 text-base text-soft">{note}</p>}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl bg-ink px-6 py-8 text-center text-base text-soft">{children}</div>;
}

/** Shows placeholders or a failure message until the card's data is ready. */
export function BillsGate({ children }: { children: React.ReactNode }) {
  const { loading, failed } = useBills();
  if (failed) {
    return (
      <Card className="mt-10 space-y-5 text-center">
        <p className="text-lg font-semibold">Could not load your purchases.</p>
        <p className="text-base text-soft">Check your connection and try again.</p>
        <button onClick={() => window.location.reload()} className={primaryButton}>Try again</button>
      </Card>
    );
  }
  if (loading) {
    return (
      <div role="status" aria-label="Loading" className="animate-pulse space-y-4 pt-2">
        <div className="h-12 w-1/2 rounded-full bg-card" />
        <div className="h-40 rounded-[28px] bg-card" />
        <div className="h-64 rounded-[28px] bg-card" />
      </div>
    );
  }
  return children;
}

export function MarkPaidButton({ bill, onDark, onPaid }: { bill: Bill; onDark?: boolean; onPaid: (bill: Bill) => void }) {
  return (
    <button onClick={() => onPaid(bill)} className={cn(primaryButton, onDark && "bg-ink text-cream")}>
      <Check className="size-5" strokeWidth={2.5} /> Mark as paid
    </button>
  );
}

/** Totals of recent bills, oldest to newest. */
export function BillBars({ bills }: { bills: Bill[] }) {
  const shown = bills.filter((bill) => bill.isCurrent || bill.hasEnded).slice(0, 5).reverse();
  const top = Math.max(1, ...shown.map((bill) => bill.spent));
  return (
    <div className="flex items-end gap-2.5 lg:gap-6">
      {shown.map((bill) => (
        <div key={bill.id} className="min-w-0 flex-1 text-center">
          <p className="money text-xs font-semibold lg:text-[15px]">
            {bill.spent >= 100000 ? `₹${(bill.spent / 100000).toFixed(1)}L` : bill.spent >= 1000 ? `₹${(bill.spent / 1000).toFixed(1)}k` : formatMoney(Math.round(bill.spent))}
          </p>
          <div className={cn("my-2 rounded-xl", bill.isCurrent ? "bg-brand" : "bg-line")} style={{ height: 10 + (bill.spent / top) * 130 }} />
          <p className="text-sm text-soft">{shortMonth(bill.startDate)}</p>
        </div>
      ))}
    </div>
  );
}
