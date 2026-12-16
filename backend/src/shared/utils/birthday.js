const { AppError } = require("./errors");

const IST_OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata (UTC+05:30)
const DOB_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Return current (or given) date components in Asia/Kolkata (IST).
 */
function getIstDateParts(date = new Date()) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + 1; // 1-12
  const day = ist.getUTCDate(); // 1-31
  const hour = ist.getUTCHours(); // 0-23
  const minute = ist.getUTCMinutes();
  const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

  return { year, month, day, hour, minute, dateKey, isLeapYear };
}

/**
 * Validate and normalize a YYYY-MM-DD date of birth string.
 * Returns `{ dateOfBirth, dobMonth, dobDay }`, or null fields when cleared.
 */
function parseAndValidateDob(input) {
  if (input === undefined) return undefined;
  if (input === null) {
    return { dateOfBirth: null, dobMonth: null, dobDay: null };
  }

  const trimmed = String(input).trim();
  if (!trimmed) {
    return { dateOfBirth: null, dobMonth: null, dobDay: null };
  }

  const match = DOB_REGEX.exec(trimmed);
  if (!match) {
    throw new AppError("Date of birth must be in YYYY-MM-DD format", 400);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const { year: currentYear, dateKey: todayIst } = getIstDateParts();
  if (year < 1900 || year > currentYear) {
    throw new AppError(`Birth year must be between 1900 and ${currentYear}`, 400);
  }
  if (month < 1 || month > 12) {
    throw new AppError("Invalid birth month in date of birth", 400);
  }

  const maxDayInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > maxDayInMonth) {
    throw new AppError("Invalid calendar day in date of birth", 400);
  }

  const normalized = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (normalized > todayIst) {
    throw new AppError("Date of birth cannot be in the future", 400);
  }

  return {
    dateOfBirth: normalized,
    dobMonth: month,
    dobDay: day,
  };
}

module.exports = {
  IST_OFFSET_MS,
  getIstDateParts,
  parseAndValidateDob,
};
