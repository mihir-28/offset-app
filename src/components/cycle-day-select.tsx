"use client";

/** Native picker for the day a card's bill starts. */
export function CycleDaySelect({ value, onChange, id }: { value: number; onChange: (day: number) => void; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="text-base text-soft">Bill starts on day</label>
      <select id={id} value={value} onChange={(event) => onChange(Number(event.target.value))} className="mt-2 h-14 w-full rounded-full bg-raised px-5 text-[17px] font-semibold text-cream">
        {Array.from({ length: 28 }, (_, index) => index + 1).map((day) => <option key={day} value={day}>{day}</option>)}
      </select>
      <p className="mt-2 text-sm text-soft">The day after your bank&apos;s statement date.</p>
    </div>
  );
}
