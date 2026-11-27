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
  instagram: `<rect x="6" y="6" width="12" height="12" rx="3"/><circle cx="12" cy="12" r="2.6"/><circle cx="15.6" cy="8.4" r="0.7"/>`,
  tiktok: `<path d="M14.2 6v7.4a2.8 2.8 0 1 1-2-2.65V9.4c1 .6 2.1 1 3.3 1.05"/>`,
  youtube: `<rect x="5" y="7" width="14" height="10" rx="2.2"/><path d="M11 10.2v3.6l3.3-1.8z"/>`,
  contact: `<rect x="5" y="6" width="14" height="12" rx="2"/><circle cx="9.5" cy="11" r="1.6"/><path d="M13.2 9.5h3.2M13.2 12h3.2M7.5 15.4h9"/>`,
  estimate: `<rect x="7" y="6.5" width="10" height="12.5" rx="1.5"/><path d="M9.2 5.2h5.6v2.4H9.2z"/><path d="M9.5 12h5M9.5 15h5"/>`,
};

export function iconSvg(name) {
  const body = ICONS[String(name ?? "").trim().toLowerCase()];
  if (!body) return "";
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
