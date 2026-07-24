// utils/dateHelpers.js
//
// Small helpers for working with "is this booking in the past?" checks.
//
// Why this file exists: the server (e.g. on Render) usually runs in a US
// data center, but Subaluxe operates in Pondicherry, India (IST, UTC+5:30).
// If we just used `new Date()` and compared calendar dates directly, a
// booking could be wrongly accepted or rejected near midnight depending on
// which side of the date line the server's clock happens to be on. Instead,
// we explicitly compute "today" and "now" in Asia/Kolkata time using the
// built-in Intl API, so no extra timezone library is needed.

const BUSINESS_TIMEZONE = 'Asia/Kolkata';

/** Returns today's date in the business timezone as "YYYY-MM-DD". */
function getTodayInBusinessTimezone() {
  // en-CA locale formats dates as YYYY-MM-DD, which is exactly what we need.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Returns the current time in the business timezone as "HH:MM" (24-hour). */
function getCurrentTimeInBusinessTimezone() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: BUSINESS_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

/**
 * Checks whether a given "YYYY-MM-DD" + "HH:MM" pair is in the past,
 * relative to the business's local time.
 */
function isDateTimeInPast(dateStr, timeStr) {
  const today = getTodayInBusinessTimezone();

  if (dateStr < today) return true;
  if (dateStr > today) return false;

  // Same calendar day in IST — compare times. Zero-padded "HH:MM" strings
  // compare correctly with plain string comparison.
  const nowTime = getCurrentTimeInBusinessTimezone();
  return timeStr <= nowTime;
}

module.exports = {
  BUSINESS_TIMEZONE,
  getTodayInBusinessTimezone,
  getCurrentTimeInBusinessTimezone,
  isDateTimeInPast,
};
