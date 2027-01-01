import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** ₹1,23,456 or ₹1,23,456.50. Paise show only when there are any; float drift is rounded away. */
export function formatMoney(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const text = Math.abs(rounded).toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${rounded < 0 ? "-" : ""}₹${text}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const shortMonth = (date: Date) => MONTHS[date.getMonth()];

/** "28 Dec", with the year added when it is not this year. */
export function formatDay(date: Date, now = new Date()): string {
  const year = date.getFullYear();
  return `${date.getDate()} ${shortMonth(date)}${year === now.getFullYear() ? "" : ` ${year}`}`;
}
