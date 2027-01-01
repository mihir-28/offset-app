/**
 * Utility functions to calculate credit card statement cycles
 * (17th of a month to 16th of the following month)
 */

export interface CycleBounds {
  startDate: Date;
  endDate: Date;
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

/**
 * Calculates the start and end dates of the billing cycle for a given transaction date and cycleStartDay.
 * Cycle boundary: cycleStartDay of a month to cycleStartDay-1 of the next month.
 */
export function getCycleBounds(date: Date, cycleStartDay: number = 17): CycleBounds {
  const d = new Date(date.getTime());
  const year = d.getFullYear();
  const month = d.getMonth(); // 0-indexed
  const day = d.getDate();

  let startYear = year;
  let startMonth = month;
  
  if (day < cycleStartDay) {
    // Current date is before the cycle start day, so the cycle started in the previous month
    startMonth = month - 1;
    if (startMonth < 0) {
      startMonth = 11;
      startYear = year - 1;
    }
  }

  // Start Date: cycleStartDay of startMonth at 00:00:00.000
  const startDate = new Date(startYear, startMonth, cycleStartDay, 0, 0, 0, 0);

  // End Date: one day before cycleStartDay of the next month at 23:59:59.999
  let endYear = startYear;
  let endMonth = startMonth + 1;
  if (endMonth > 11) {
    endMonth = 0;
    endYear = startYear + 1;
  }
  const endDate = new Date(endYear, endMonth, cycleStartDay - 1, 23, 59, 59, 999);

  return { startDate, endDate };
}

/**
 * Formats a Date object to YYYY-MM-DD
 */
export function formatDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Generates a unique cycle ID based on its start date
 */
export function getCycleId(startDate: Date): string {
  return formatDateKey(startDate);
}

/**
 * Generates the user-friendly title of the cycle, e.g., "17 May - 16 Jun"
 */
export function getCycleTitle(startDate: Date, endDate: Date): string {
  const startDay = startDate.getDate();
  const startMonthStr = MONTH_NAMES[startDate.getMonth()];
  const endDay = endDate.getDate();
  const endMonthStr = MONTH_NAMES[endDate.getMonth()];
  
  return `${startDay} ${startMonthStr} - ${endDay} ${endMonthStr}`;
}

/** Like getCycleTitle, but with the year on both ends: "22 Dec 2026 - 21 Jan 2027" */
export function getCycleRange(startDate: Date, endDate: Date): string {
  const format = (date: Date) => `${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
  return `${format(startDate)} - ${format(endDate)}`;
}

/** Payment due date: dueDays after the statement closes. */
export function getDueDate(endDate: Date, dueDays: number): Date {
  return new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() + dueDays, 23, 59, 59, 999);
}

/** Start date encoded in a cycle document ID. Unlike Date getters, this does not depend on the device time zone. */
export function getCycleIdDate(cycleId: string): Date | null {
  const match = /(\d{4})-(\d{2})-(\d{2})$/.exec(cycleId);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

/** True when a cycle was created for a different billing day than the card uses now. */
export function isStaleCycleId(cycleId: string, cycleStartDay: number): boolean {
  const start = getCycleIdDate(cycleId);
  return start !== null && start.getDate() !== cycleStartDay;
}

/** The cycle that replaces a stale one: whichever covers the middle of its period. */
export function getReplacementBounds(staleCycleId: string, cycleStartDay: number): CycleBounds | null {
  const start = getCycleIdDate(staleCycleId);
  if (!start) return null;
  return getCycleBounds(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 15), cycleStartDay);
}
