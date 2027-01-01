"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ListFilter, Search, X } from "lucide-react";
import { BillsGate, Card, Empty, PageTitle, roundButton } from "../../components/offset-ui";
import { TransactionList } from "../../components/transaction-list";
import { useBills } from "../../context/bills-context";
import { sumTotals } from "../../lib/bills";
import { getBucketColor } from "../../lib/bucket-colors";
import { formatDateKey } from "../../lib/cycle-utils";
import type { TransactionData } from "../../lib/db-helpers";
import { cn, formatMoney } from "../../lib/utils";

function Spending() {
  const { transactions, buckets, now } = useBills();
  const [search, setSearch] = useState("");
  const [bucket, setBucket] = useState<string | null>(useSearchParams().get("bucket"));
  const [showDates, setShowDates] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const names = [...new Set([...buckets, ...transactions.map((tx) => tx.owner).filter(Boolean)])];
  const needle = search.trim().toLowerCase();
  const filtered = Boolean(needle || from || to);
  const shown = transactions.filter((tx) => {
    const day = formatDateKey(tx.transactionDate);
    return (!bucket || tx.owner === bucket) && (!needle || tx.transactionName.toLowerCase().includes(needle)) && (!from || day >= from) && (!to || day <= to);
  });

  // Already sorted newest first, so months come out in order.
  const months = new Map<string, TransactionData[]>();
  shown.forEach((tx) => {
    const month = tx.transactionDate.toLocaleDateString("en-GB", { month: "long", ...(tx.transactionDate.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
    months.set(month, [...(months.get(month) || []), tx]);
  });
  const totals = sumTotals(shown);

  const clearDates = () => { setFrom(""); setTo(""); };

  return (
    <>
      <PageTitle title="Spending">
        <button
          onClick={() => { if (showDates) clearDates(); setShowDates(!showDates); }}
          aria-expanded={showDates}
          aria-label={showDates ? "Clear dates" : "Filter by date"}
          className={cn(roundButton, showDates && "bg-cream text-ink hover:bg-cream")}
        >
          {showDates ? <X className="size-[22px]" /> : <ListFilter className="size-[22px]" />}
        </button>
      </PageTitle>

      <label className="mt-6 flex h-14 items-center gap-3 rounded-full bg-card px-5 text-soft focus-within:ring-2 focus-within:ring-brand">
        <Search className="size-[22px] shrink-0" />
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search purchases" aria-label="Search purchases" className="min-w-0 flex-1 bg-transparent text-[17px] text-cream outline-none placeholder:text-soft" />
      </label>

      {showDates && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          {([["From", from, setFrom], ["To", to, setTo]] as const).map(([label, value, setValue]) => (
            <label key={label} className="rounded-3xl bg-card px-5 py-3 text-sm text-soft">
              {label}
              <input type="date" value={value} onChange={(event) => setValue(event.target.value)} className="mt-0.5 block h-8 w-full min-w-0 bg-transparent text-base font-semibold text-cream outline-none" />
            </label>
          ))}
        </div>
      )}

      <div className="-mx-5 mt-4 flex gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" role="group" aria-label="Bucket">
        {[null, ...names].map((name) => (
          <button key={name ?? ""} onClick={() => setBucket(name)} aria-pressed={bucket === name} className={cn("flex h-[46px] shrink-0 items-center gap-2 rounded-full px-5 text-base font-semibold transition active:scale-95", bucket === name ? "bg-cream text-ink" : "bg-card text-cream")}>
            {name && <span className="size-[11px] rounded-full" style={{ background: getBucketColor(name) }} />}
            {name ?? "All"}
          </button>
        ))}
      </div>

      {filtered && shown.length > 0 && (
        <p className="mt-5 px-1.5 text-base text-soft">{shown.length} {shown.length === 1 ? "purchase" : "purchases"}, {formatMoney(totals.spent)} spent, {formatMoney(totals.left)} left</p>
      )}

      {shown.length === 0 ? (
        <div className="mt-6"><Empty>{transactions.length ? "No purchases match." : "Your purchases will show up here."}</Empty></div>
      ) : (
        <div className="lg:grid lg:grid-cols-2 lg:gap-x-5">
          {[...months].map(([month, items]) => (
            <section key={month} className="mt-7">
              <div className="mb-3.5 flex items-baseline justify-between px-1.5">
                <h2 className="display text-[21px]">{month}</h2>
                <p className="money text-xl font-bold">{formatMoney(sumTotals(items).spent)}</p>
              </div>
              <Card className="px-5 py-2"><TransactionList transactions={items} /></Card>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

export default function SpendingPage() {
  return <BillsGate><Spending /></BillsGate>;
}
