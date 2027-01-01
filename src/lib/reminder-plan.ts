import { formatDateKey, getCycleBounds, getDueDate } from "./cycle-utils";

export interface ReminderCard {
  id: string;
  name: string;
  cycleStartDay: number;
  dueDays?: number;
}

export interface PlannedReminder {
  at: Date;
  title: string;
  body: string;
}

const REMINDER_HOUR = 10;
const MONTHS_AHEAD = 6;
// ponytail: Android allows 500 alarms per app. Each app launch re-plans, so the soonest 200 are plenty.
const MAX_REMINDERS = 200;

function atReminderHour(date: Date, offsetDays: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays, REMINDER_HOUR);
}

/**
 * Reminders for every card, soonest first. settledCycles holds `${cardId}_${startDate}` keys
 * of paid or closed statements, which need no payment reminder.
 */
export function planReminders(cards: ReminderCard[], settledCycles: Set<string>, now = new Date()): PlannedReminder[] {
  const reminders: PlannedReminder[] = [];

  for (const card of cards) {
    // Start two statements back: a due date can fall well into the following cycle.
    for (let offset = -2; offset <= MONTHS_AHEAD; offset++) {
      const current = getCycleBounds(now, card.cycleStartDay).startDate;
      const { startDate, endDate } = getCycleBounds(
        new Date(current.getFullYear(), current.getMonth() + offset, card.cycleStartDay),
        card.cycleStartDay
      );

      reminders.push({
        at: atReminderHour(endDate, -2),
        title: `${card.name}: statement closing soon`,
        body: "Your billing cycle ends in 2 days.",
      });

      if (settledCycles.has(`${card.id}_${formatDateKey(startDate)}`)) continue;

      if (card.dueDays) {
        const due = getDueDate(endDate, card.dueDays);
        reminders.push(
          { at: atReminderHour(due, -3), title: `${card.name}: bill due in 3 days`, body: "Pay it, then mark the statement as paid in Offset." },
          { at: atReminderHour(due, 0), title: `${card.name}: bill due today`, body: "Pay it, then mark the statement as paid in Offset." }
        );
      } else {
        reminders.push(
          { at: atReminderHour(endDate, 2), title: `${card.name}: bill generated`, body: "Your card bill was generated yesterday. Review and pay it when ready." },
          { at: atReminderHour(endDate, 11), title: `${card.name}: bill payment reminder`, body: "Your card bill was generated 10 days ago. Do not forget to pay it." }
        );
      }
    }
  }

  return reminders
    .filter((reminder) => reminder.at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_REMINDERS);
}
