import { parseCsv } from "./csv.js";
import { isActiveOn, parseDate, todayInTimeZone } from "./dates.js";
import { EMPTY_MESSAGE, MAX_ACTIVE } from "./messages.js";

const ACCENTS = new Set(["pine", "navy", "ember"]);
const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "tel:", "sms:", "mailto:"]);

export function parseSettings(csvText) {
  const rows = parseCsv(csvText);
  const settings = {};
  for (const row of rows) {
    const key = String(row[0] ?? "").trim().toLowerCase();
    if (!key || key === "key" || key === "setting") continue;
    settings[key] = String(row[1] ?? "").trim();
  }
  return settings;
}

export function sanitizeColor(value, fallback = "#223855") {
  const raw = String(value ?? "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw) || /^#[0-9a-fA-F]{3}$/.test(raw)) return raw;
  return fallback;
}

function columnIndex(header, name) {
  const exact = header.indexOf(name);
  if (exact >= 0) return exact;
  return header.findIndex((item) => item.startsWith(`${name} `) || item.startsWith(`${name}(`));
}

function isHidden(value) {
  const flag = String(value ?? "").trim().toLowerCase();
  return flag === "false" || flag === "0" || flag === "no" || flag === "n" || flag === "hide" || flag === "hidden";
}

function parseShownLinks(rows, header) {
  const orderI = columnIndex(header, "order");
  const showI = columnIndex(header, "show");
  const labelI = columnIndex(header, "label");
  const subtitleI = columnIndex(header, "subtitle");
  const urlI = columnIndex(header, "url");
  const iconI = columnIndex(header, "icon");
  const records = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const record = {
      sheetRow: i + 1,
      order: cell(row, orderI),
      show: cell(row, showI),
      title: cell(row, labelI),
      subtitle: cell(row, subtitleI),
      url: cell(row, urlI),
      icon: cell(row, iconI).toLowerCase(),
    };
    const filled = [record.order, record.show, record.title, record.subtitle, record.url, record.icon]
      .some((value) => value !== "");
    if (!filled) continue;
    records.push(record);
  }
  return { schema: "card", records, headerProblem: "" };
}

export function parseLinkRows(csvText) {
  const rows = parseCsv(csvText);
  if (rows.length === 0) {
    return { records: [], headerProblem: "The Links tab is empty." };
  }
  const header = rows[0].map((item) => String(item).trim().toLowerCase());
  if (header.includes("label") && header.includes("url")) {
    return parseShownLinks(rows, header);
  }
  const titleI = header.indexOf("title");
  const urlI = header.indexOf("url");
  if (titleI < 0 || urlI < 0) {
    return { records: [], headerProblem: "The Links tab needs title and url columns." };
  }
  const startI = header.indexOf("start_date");
  const endI = header.indexOf("end_date");
  const pinI = header.indexOf("pinned");
  const catI = header.indexOf("category");
  const records = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const record = {
      sheetRow: i + 1,
      title: cell(row, titleI),
      url: cell(row, urlI),
      start: cell(row, startI),
      end: cell(row, endI),
      pinned: cell(row, pinI),
      category: cell(row, catI),
    };
    const filled = [record.title, record.url, record.start, record.end, record.pinned, record.category]
      .some((value) => value !== "");
    if (!filled) continue;
    records.push(record);
  }
  return { schema: "rows", records, headerProblem: "" };
}

function cell(row, index) {
  if (index < 0) return "";
  return String(row[index] ?? "").trim();
}

export function isSafeRelativeUrl(raw) {
  const value = String(raw ?? "").trim();
  if (!value || value.startsWith("//") || value.includes("\\") || value.includes("..")) return false;
  if (/[\u0000-\u0020]/.test(value)) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) return false;
  return /^(data|assets)\//.test(value);
}

function isAllowedLogoUrl(href) {
  return href.startsWith("https://") || isSafeRelativeUrl(href);
}

export function classifyUrl(raw) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return { ok: false, reason: "missing URL" };
  if (isSafeRelativeUrl(trimmed)) return { ok: true, href: trimmed };
  if (/[\u0000-\u0020]/.test(trimmed)) {
    return { ok: false, reason: "URL must start with http, https, tel, or sms" };
  }
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, reason: "URL must start with http, https, tel, or sms" };
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol.toLowerCase())) {
    return { ok: false, reason: "URL must start with http, https, tel, or sms" };
  }
  return { ok: true, href: trimmed };
}

export function phoneHref(kind, raw) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  let cleaned = trimmed.replace(/[^\d+]/g, "");
  if (cleaned.startsWith("00")) cleaned = `+${cleaned.slice(2)}`;
  if (!/^\+?\d{7,15}$/.test(cleaned)) return "";
  return `${kind}:${cleaned}`;
}

export function directionsHref(address, directionsUrl) {
  const explicit = String(directionsUrl ?? "").trim();
  if (explicit) {
    const classified = classifyUrl(explicit);
    if (classified.ok && (classified.href.startsWith("https://") || classified.href.startsWith("http://"))) {
      return classified.href;
    }
  }
  const place = String(address ?? "").trim();
  if (!place) return "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

function isPinned(value) {
  const flag = String(value ?? "").trim().toLowerCase();
  return flag === "y" || flag === "yes" || flag === "true" || flag === "1";
}

function settingValue(settings, ...keys) {
  for (const key of keys) {
    if (settings[key]) return settings[key];
  }
  return "";
}

function emailHref(value) {
  const email = String(value ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "";
  return `mailto:${email}`;
}

function buildCardModel(settings, records, options, now, today, timezone) {
  const problems = [];
  const logoSource = settingValue(settings, "logo_url", "logourl");
  let logoUrl = "";
  if (logoSource) {
    const logo = classifyUrl(logoSource);
    if (logo.ok && isAllowedLogoUrl(logo.href)) logoUrl = logo.href;
    else {
      problems.push({
        row: null,
        title: "LogoURL",
        message: "logo URL must start with https. The logo was skipped.",
      });
    }
  }

  const websiteSource = settingValue(settings, "website");
  let websiteHref = "";
  if (websiteSource) {
    const website = classifyUrl(websiteSource);
    if (website.ok && (website.href.startsWith("https://") || website.href.startsWith("http://"))) {
      websiteHref = website.href;
    }
  }

  const candidates = [];
  for (const record of records) {
    if (isHidden(record.show)) continue;
    if (!record.title) {
      problems.push({ row: record.sheetRow, title: "", message: "missing title" });
      continue;
    }
    const url = classifyUrl(record.url);
    if (!url.ok) {
      problems.push({ row: record.sheetRow, title: record.title, message: url.reason });
      continue;
    }
    const orderNumber = Number(record.order);
    candidates.push({
      title: record.title,
      subtitle: record.subtitle,
      href: url.href,
      icon: record.icon,
      order: Number.isFinite(orderNumber) ? orderNumber : Number.POSITIVE_INFINITY,
      sheetOrder: record.sheetRow,
    });
  }

  candidates.sort((a, b) => a.order - b.order || a.sheetOrder - b.sheetOrder);
  const overflow = Math.max(0, candidates.length - MAX_ACTIVE);
  if (overflow > 0) {
    problems.push({
      row: null,
      title: "",
      message: `${candidates.length} active links; showing the first ${MAX_ACTIVE}.`,
    });
  }

  const orgName = settingValue(settings, "org_name", "title") || "Links";
  const phone = settingValue(settings, "phone");
  const address = settingValue(settings, "address");
  return {
    fatal: "",
    layout: "card",
    example: Boolean(options.example) || orgName.toUpperCase().startsWith("EXAMPLE"),
    orgName,
    tagline: settingValue(settings, "tagline"),
    serviceArea: settingValue(settings, "service_area", "servicearea"),
    accent: "navy",
    headerColor: sanitizeColor(settingValue(settings, "headercolor", "header_color")),
    logoUrl,
    phoneDisplay: phone,
    phoneHref: phoneHref("tel", phone),
    textDisplay: "",
    textHref: "",
    directionsHref: directionsHref(address),
    address,
    email: settingValue(settings, "email"),
    emailHref: emailHref(settingValue(settings, "email")),
    websiteHref,
    links: candidates.slice(0, MAX_ACTIVE).map((link) => ({
      title: link.title,
      subtitle: link.subtitle,
      href: link.href,
      icon: link.icon,
      category: "",
      pinned: false,
    })),
    problems,
    overflow,
    emptyMessage: candidates.length === 0 ? EMPTY_MESSAGE : "",
    today,
    timezone,
    pageUrl: options.pageUrl || "",
    stale: Boolean(options.stale),
  };
}

export function buildPageModel(settingsText, linksText, options = {}) {
  const settings = parseSettings(settingsText);
  const parsed = parseLinkRows(linksText);
  const now = options.now instanceof Date ? options.now : new Date(options.now ?? Date.now());
  const timezone = settings.timezone || "America/New_York";
  const today = todayInTimeZone(timezone, now);
  const problems = [];

  if (parsed.headerProblem) {
    return {
      fatal: parsed.headerProblem,
      problems: [{ row: null, title: "", message: parsed.headerProblem }],
    };
  }

  if (parsed.schema === "card") {
    return buildCardModel(settings, parsed.records, options, now, today, timezone);
  }

  const accentRaw = String(settings.accent || "").trim().toLowerCase();
  const accent = ACCENTS.has(accentRaw) ? accentRaw : "pine";
  if (settings.accent && !ACCENTS.has(accentRaw)) {
    problems.push({
      row: null,
      title: "accent",
      message: "accent must be pine, navy, or ember. Pine is being used.",
    });
  }

  let logoUrl = "";
  if (settings.logo_url) {
    const logo = classifyUrl(settings.logo_url);
    if (logo.ok && isAllowedLogoUrl(logo.href)) logoUrl = logo.href;
    else {
      problems.push({
        row: null,
        title: "logo_url",
        message: "logo URL must start with https. The logo was skipped.",
      });
    }
  }

  const candidates = [];
  for (const record of parsed.records) {
    if (!record.title) {
      problems.push({ row: record.sheetRow, title: "", message: "missing title" });
      continue;
    }
    const url = classifyUrl(record.url);
    if (!url.ok) {
      problems.push({
        row: record.sheetRow,
        title: record.title,
        message: url.reason,
      });
      continue;
    }
    const start = parseDate(record.start);
    const end = parseDate(record.end);
    if (start?.error) {
      problems.push({
        row: record.sheetRow,
        title: record.title,
        message: "start_date must be YYYY-MM-DD",
      });
      continue;
    }
    if (end?.error) {
      problems.push({
        row: record.sheetRow,
        title: record.title,
        message: "end_date must be YYYY-MM-DD",
      });
      continue;
    }
    const startIso = start?.iso || "";
    const endIso = end?.iso || "";
    if (!isActiveOn(startIso, endIso, today)) continue;
    candidates.push({
      title: record.title,
      href: url.href,
      category: record.category,
      pinned: isPinned(record.pinned),
      startIso,
      sheetOrder: record.sheetRow,
    });
  }

  candidates.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const aStart = a.startIso || "9999-99-99";
    const bStart = b.startIso || "9999-99-99";
    if (aStart !== bStart) return aStart < bStart ? -1 : 1;
    return a.sheetOrder - b.sheetOrder;
  });

  const overflow = Math.max(0, candidates.length - MAX_ACTIVE);
  if (overflow > 0) {
    problems.push({
      row: null,
      title: "",
      message: `${candidates.length} active links; showing the first ${MAX_ACTIVE}.`,
    });
  }
  const links = candidates.slice(0, MAX_ACTIVE).map((link) => ({
    title: link.title,
    href: link.href,
    category: link.category,
    pinned: link.pinned,
  }));

  const phoneHrefValue = phoneHref("tel", settings.phone);
  const textHrefValue = phoneHref("sms", settings.text_number);
  if (settings.phone && !phoneHrefValue) {
    problems.push({
      row: null,
      title: "phone",
      message: "phone needs at least 7 digits to make a Call button",
    });
  }
  if (settings.text_number && !textHrefValue) {
    problems.push({
      row: null,
      title: "text_number",
      message: "text number needs at least 7 digits to make a Text button",
    });
  }

  const orgName = settings.org_name || "Links";
  const example = Boolean(options.example) || orgName.toUpperCase().startsWith("EXAMPLE");

  return {
    fatal: "",
    example,
    orgName,
    tagline: settings.tagline || "",
    accent,
    logoUrl,
    phoneDisplay: settings.phone || "",
    phoneHref: phoneHrefValue,
    textDisplay: settings.text_number || "",
    textHref: textHrefValue,
    directionsHref: directionsHref(settings.address, settings.directions_url),
    links,
    problems,
    overflow,
    emptyMessage: links.length === 0 ? EMPTY_MESSAGE : "",
    today,
    timezone,
    pageUrl: options.pageUrl || "",
    stale: Boolean(options.stale),
  };
}
