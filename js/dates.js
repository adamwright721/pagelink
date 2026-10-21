const FALLBACK_ZONE = "America/New_York";

export function todayInTimeZone(timeZone, now = new Date()) {
  const zone = String(timeZone || "").trim() || FALLBACK_ZONE;
  try {
    return formatYmd(now, zone);
  } catch {
    return formatYmd(now, FALLBACK_ZONE);
  }
}

function formatYmd(now, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const bag = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${bag.year}-${bag.month}-${bag.day}`;
}

/** @returns {{ iso: string } | { error: true } | null} null means blank */
export function parseDate(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  let match = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (match) return validated(match[1], match[2], match[3]);
  match = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (match) return validated(match[3], match[1], match[2]);
  return { error: true };
}

function validated(yearText, monthText, dayText) {
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return { error: true };
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return { error: true };
  }
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { iso };
}

/** Blank start or end means that side is open. End date itself is still visible. */
export function isActiveOn(startIso, endIso, todayIso) {
  if (startIso && todayIso < startIso) return false;
  if (endIso && todayIso > endIso) return false;
  return true;
}
