"use client";

/** Native picker for a card's billing-cycle start day. */
export function CycleDaySelect({ value, onChange, id }: { value: number; onChange: (day: number) => void; id: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-zinc-300">Billing cycle starts on day</label>
      <select id={id} value={value} onChange={(event) => onChange(Number(event.target.value))} className="h-11 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100">
        {Array.from({ length: 28 }, (_, index) => index + 1).map((day) => <option key={day} value={day}>{day}</option>)}
      </select>
      <p className="text-[10px] text-zinc-500">The day after your bank&apos;s statement date.</p>
    </div>
  );
}
