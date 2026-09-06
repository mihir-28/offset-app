"use client";

import * as React from "react";
import { Input } from "./ui/input";
import { cn } from "../lib/utils";

const OPERATORS = ["+", "-", "*", "/"] as const;
const AmountOperationsContext = React.createContext<React.RefObject<((operator: string) => void) | null> | null>(null);

function OperationsRow({ insert }: { insert: (operator: string) => void }) {
  return (
    <div className="col-span-full flex w-full gap-2" role="group" aria-label="Amount and deposit operations">
      {OPERATORS.map((operator) => (
        <button
          key={operator}
          type="button"
          aria-label={`Insert ${operator}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => insert(operator)}
          className={cn(
            "h-11 flex-1 rounded-lg border border-zinc-800 bg-zinc-900 text-xl font-semibold",
            "text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 active:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-blue-400"
          )}
        >
          {operator === "*" ? "×" : operator === "/" ? "÷" : operator === "-" ? "−" : operator}
        </button>
      ))}
    </div>
  );
}

export function AmountInputGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  const activeInsert = React.useRef<((operator: string) => void) | null>(null);
  return (
    <AmountOperationsContext.Provider value={activeInsert}>
      <div className={className}>
        {children}
        <OperationsRow insert={(operator) => activeInsert.current?.(operator)} />
      </div>
    </AmountOperationsContext.Provider>
  );
}

/**
 * Amount field that accepts math expressions ("100+50*2").
 *
 * Mobile keypads set by inputMode="decimal" only offer digits and ".", so the
 * operator row supplies the rest. Buttons insert at the caret and never take
 * focus, which keeps the keypad open mid-expression.
 */
export function AmountInput({
  value,
  onValueChange,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type" | "inputMode"> & {
  value: string;
  onValueChange: (value: string) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const operationsRef = React.useContext(AmountOperationsContext);

  const insert = (operator: string) => {
    const input = inputRef.current;
    if (!input) return;
    const start = input.selectionStart ?? value.length;
    const end = input.selectionEnd ?? value.length;
    onValueChange(input.value.slice(0, start) + operator + input.value.slice(end));
    // Restore the caret after React re-renders with the new value.
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + operator.length, start + operator.length);
    });
  };

  return (
    <div className="space-y-1.5">
      <Input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className={className}
        {...props}
        onFocus={(event) => {
          if (operationsRef) operationsRef.current = insert;
          props.onFocus?.(event);
        }}
      />
      {!operationsRef && <OperationsRow insert={insert} />}
    </div>
  );
}
