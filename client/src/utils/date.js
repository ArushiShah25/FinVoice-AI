const TZ = 'America/New_York';
const LOCALE = 'en-US';

// Parse a date string as noon local time to avoid UTC-midnight timezone shifts
export const parseDate = (dateStr) => new Date(dateStr.slice(0, 10) + 'T12:00:00');

// "3/28/2026"
export const formatDate = (dateStr) =>
  parseDate(dateStr).toLocaleDateString(LOCALE, { timeZone: TZ });

// "March 2026"
export const formatMonthYear = (date) =>
  date.toLocaleString(LOCALE, { month: 'long', year: 'numeric', timeZone: TZ });

// "Mar"
export const formatMonthShort = (date) =>
  date.toLocaleString(LOCALE, { month: 'short', timeZone: TZ });

// Get { month, year } from a transaction date string (month is 1-indexed)
export const getMonthYear = (dateStr) => {
  const d = parseDate(dateStr);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
};
