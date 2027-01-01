"use client";

import * as React from "react";
import { cn } from "../lib/utils";

const OPERATORS = [["+", "+"], ["-", "−"], ["*", "×"], ["/", "÷"]] as const;

/**
 * Amount field that accepts sums ("100+50*2").
 *
 * Mobile keypads set by inputMode="decimal" only offer digits and ".", so a row of
 * operators appears while the field is focused. The buttons insert at the caret and
 * never take focus, which keeps the keypad open mid-sum.
 */
export function AmountInput({ value, onValueChange, className, symbolClassName, ...props }: Omit<React.ComponentProps<"input">, "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
  symbolClassName?: string;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  const insert = (operator: string) => {
    const input = inputRef.current;
    if (!input) return;
    const start = input.selectionStart ?? value.length;
    const end = input.selectionEnd ?? value.length;
    onValueChange(input.value.slice(0, start) + operator + input.value.slice(end));
    // Restore the caret after React re-renders with the new value.
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + 1, start + 1);
    });
  };

  return (
    <div className="group/amount">
      <div className="flex items-center justify-center">
      <span aria-hidden="true" className={cn("shrink-0", value ? "text-soft" : "text-zinc-500", symbolClassName)}>₹</span>
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className={cn("w-full min-w-0 bg-transparent text-cream outline-none placeholder:text-zinc-500", className)}
        {...props}
      />
      </div>
      <div role="group" aria-label="Insert operator" className="mt-3 hidden gap-2 group-focus-within/amount:flex">
        {OPERATORS.map(([operator, symbol]) => (
          <button key={operator} type="button" tabIndex={-1} aria-label={`Insert ${operator}`} onPointerDown={(event) => event.preventDefault()} onMouseDown={(event) => event.preventDefault()} onClick={() => insert(operator)} className="h-11 min-w-0 flex-1 rounded-full bg-raised text-xl font-semibold text-cream active:bg-line">
            {symbol}
          </button>
        ))}
      </div>
    </div>
  );
}
