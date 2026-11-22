export const SHARING_ERROR =
  "PageLink can't read this Sheet. Set sharing to 'anyone with the link can view' and try again.";

export const NOT_A_SHEET_ERROR =
  "Paste the Google Sheet link from the address bar. It looks like https://docs.google.com/spreadsheets/d/…";

export const UPDATING_MESSAGE = "Links are loading / unavailable";

export const EMPTY_MESSAGE = "No links this week.";

export const MAX_ACTIVE = 30;

export const CAPTION_BIO = "Times and links: link in our bio";

export const CAPTION_BOOK = "Book online, link on our Page";

export const PAGE_URL_MISSING = "Paste your page link in Settings next to page_url";

export function usageText(count) {
  return `link posts used this month: ${count} of 2`;
}

export function warningText(count) {
  return count > 2 ? `${count} of 2 link posts planned` : "";
}
