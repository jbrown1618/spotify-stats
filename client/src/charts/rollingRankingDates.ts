export type IntervalUnit = "days" | "weeks" | "months" | "years";

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Always offset the original date, so Jan 31 -> Feb 28 -> Mar 31 does not drift.
export function offsetDate(value: string, amount: number, unit: IntervalUnit): string {
  if (!isCalendarDate(value) || !Number.isSafeInteger(amount)) return "";
  const date = new Date(`${value}T00:00:00Z`);
  if (unit === "days" || unit === "weeks") {
    date.setUTCDate(date.getUTCDate() + amount * (unit === "weeks" ? 7 : 1));
  } else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + amount * (unit === "years" ? 12 : 1));
    const monthEnd = new Date(date);
    monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
    date.setUTCDate(Math.min(day, monthEnd.getUTCDate()));
  }
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999) {
    return "";
  }
  return date.toISOString().slice(0, 10);
}

export function lastStepIndex(
  minDate: string,
  maxDate: string,
  step: number,
  unit: IntervalUnit,
): number {
  const min = new Date(`${minDate}T00:00:00Z`);
  const max = new Date(`${maxDate}T00:00:00Z`);
  const distance = unit === "days" || unit === "weeks"
    ? (max.getTime() - min.getTime()) / 86400000 / (unit === "weeks" ? 7 : 1)
    : ((max.getUTCFullYear() - min.getUTCFullYear()) * 12 +
        max.getUTCMonth() - min.getUTCMonth()) / (unit === "years" ? 12 : 1);
  const index = Math.floor(distance / step);
  const lastDate = offsetDate(minDate, index * step, unit);
  return !lastDate || lastDate > maxDate ? Math.max(0, index - 1) : index;
}
