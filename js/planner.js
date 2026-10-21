import { CAPTION_BIO, CAPTION_BOOK, PAGE_URL_MISSING, usageText, warningText } from "./messages.js";

export function isDirectLink(value) {
  return String(value ?? "").trim().toUpperCase() === "Y";
}

export function isCaptionRow(value) {
  return String(value ?? "").trim().toUpperCase() === "N";
}

export function captionsFor(hasDirectLink, pageUrl) {
  if (!isCaptionRow(hasDirectLink)) return [];
  const url = String(pageUrl ?? "").trim();
  return [CAPTION_BIO, CAPTION_BOOK, url || PAGE_URL_MISSING];
}

/**
 * Count Y rows whose date falls in the same calendar month as todayIso (YYYY-MM-DD).
 * Blank dates are not counted. This mirrors the Planner tab's COUNTIFS formula.
 */
export function planMonth(rows, todayIso, pageUrl = "") {
  const month = String(todayIso).slice(0, 7);
  let used = 0;
  const annotated = rows.map((row) => {
    const date = String(row.date ?? "").trim().slice(0, 10);
    if (isDirectLink(row.has_direct_link) && date.slice(0, 7) === month) used += 1;
    return {
      ...row,
      captions: captionsFor(row.has_direct_link, pageUrl),
    };
  });
  return {
    used,
    usage: usageText(used),
    warning: warningText(used),
    rows: annotated,
  };
}
