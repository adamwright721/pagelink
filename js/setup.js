import { buildPageModel } from "./model.js";
import { NOT_A_SHEET_ERROR, SHARING_ERROR } from "./messages.js";
import { joinUrl, reservedSlugs, slugify, suggestSlug } from "./paths.js";
import { pngDataUrl, qrPng } from "./qr.js";
import { fetchCsv, parseSheetInput, sheetCsvUrls } from "./sheets.js";

function existingSlugs(config) {
  return (config?.pages || []).map((page) => String(page.slug || "").toLowerCase()).filter(Boolean);
}

export async function submitSetup({
  sheetLink,
  slug = "",
  config = { pages: [] },
  origin,
  basePath,
  fetchImpl,
  now = Date.now(),
}) {
  const parsed = parseSheetInput(sheetLink);
  if (!parsed.ok) {
    return { ok: false, created: false, message: NOT_A_SHEET_ERROR };
  }

  const urls = sheetCsvUrls(parsed);
  let linksText;
  let settingsText;
  try {
    [linksText, settingsText] = await Promise.all([
      fetchCsv(fetchImpl, urls.links),
      fetchCsv(fetchImpl, urls.settings),
    ]);
  } catch {
    return { ok: false, created: false, message: SHARING_ERROR };
  }

  const probe = buildPageModel(settingsText, linksText, { now });
  if (probe.fatal) {
    return {
      ok: false,
      created: false,
      message: "The sheet needs a Settings tab and a Links tab with columns title, url, start_date, end_date, pinned, and category. Start from the PageLink template.",
    };
  }

  const url = joinUrl(origin, basePath, `p/${parsed.id}`);
  const qrBytes = await qrPng(url);
  const model = buildPageModel(settingsText, linksText, {
    now,
    pageUrl: url,
  });
  model.pageUrl = url;
  model.qrDataUrl = pngDataUrl(qrBytes);

  const taken = new Set([...existingSlugs(config), ...reservedSlugs()]);
  let slugNote = "";
  let suggestedSlug = "";
  const wanted = slugify(slug);
  if (String(slug || "").trim() && !wanted) {
    slugNote = "Use letters and numbers for the short address, like grace-ocala.";
  } else if (wanted) {
    suggestedSlug = suggestSlug(wanted, taken);
    if (reservedSlugs().has(wanted)) {
      slugNote = `That address is reserved. Use ${suggestedSlug}. The link below works now. A short address starts working only after the host adds it.`;
    } else if (suggestedSlug !== wanted) {
      slugNote = `That address is taken. Use ${suggestedSlug}. The link below works now. A short address starts working only after the host adds it.`;
    } else {
      slugNote = `The link below works now. Short address ${wanted} is not turned on from this form. The person who hosts PageLink can add it later.`;
    }
  }

  const pretty = (config.pages || []).find((page) => {
    const blob = `${page.links || ""} ${page.settings || ""} ${page.sheetId || ""}`;
    return blob.includes(parsed.id);
  });

  return {
    ok: true,
    created: true,
    url,
    qrPng: qrBytes,
    qrDataUrl: model.qrDataUrl,
    model,
    slugNote,
    suggestedSlug,
    prettyUrl: pretty ? joinUrl(origin, basePath, pretty.slug) : "",
    sheetId: parsed.id,
  };
}
