const ICONS = {
  map: `<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.2"/>`,
  clock: `<circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 2"/>`,
  heart: `<path d="M12 19s-6.5-4.1-6.5-8.2A3.4 3.4 0 0 1 12 8a3.4 3.4 0 0 1 6.5 2.8C18.5 14.9 12 19 12 19z"/>`,
  message: `<path d="M6 7h12v8H9l-3 3V7z"/>`,
  people: `<circle cx="9" cy="9" r="2.2"/><circle cx="15.5" cy="9.5" r="1.8"/><path d="M5 17.5c.6-2 2.2-3 4-3s3.4 1 4 3"/><path d="M14 14.6c1.3-.3 2.6.2 3.4 1.4"/>`,
  play: `<path d="M9 7.5v9l8-4.5-8-4.5z"/>`,
  live: `<circle cx="12" cy="12" r="2.2"/><path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6"/><path d="M15.8 8.2a5.4 5.4 0 0 1 0 7.6"/>`,
  directions: `<path d="M5 12h11"/><path d="M12 7l5 5-5 5"/>`,
  email: `<path d="M5 7h14v10H5z"/><path d="M5 8l7 5 7-5"/>`,
  facebook: `<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M13 17v-4h1.6M11 13h3"/>`,
  phone: `<path d="M8 5.5h2.2l1 2.4-1.4 1a9 9 0 0 0 4.3 4.3l1-1.4 2.4 1V16a1.5 1.5 0 0 1-1.6 1.5A12.5 12.5 0 0 1 6.5 7.1 1.5 1.5 0 0 1 8 5.5z"/>`,
  website: `<circle cx="12" cy="12" r="8"/><path d="M4 12h16"/><path d="M12 4c2.2 2.3 3.3 5 3.3 8s-1.1 5.7-3.3 8c-2.2-2.3-3.3-5-3.3-8s1.1-5.7 3.3-8z"/>`,
};

export function iconSvg(name) {
  const body = ICONS[String(name ?? "").trim().toLowerCase()];
  if (!body) return "";
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
