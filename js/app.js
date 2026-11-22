import { browserStore } from "./cache.js";
import { loadSheetPair } from "./load.js";
import { buildPageModel } from "./model.js";
import { basePathFromHref, joinUrl, parseRoute } from "./paths.js";
import { qrPng, pngDataUrl } from "./qr.js";
import {
  renderAdmin,
  renderHome,
  renderLoading,
  renderMissing,
  renderPage,
  renderSetupResult,
  renderUpdating,
} from "./render.js";
import { sheetIdFromQuery } from "./paths.js";
import { sheetCsvUrls } from "./sheets.js";
import { submitSetup } from "./setup.js";

const app = document.querySelector("#app");

function siteBase() {
  const base = document.querySelector("base");
  return basePathFromHref(base?.href || `${location.origin}/`, location.origin);
}

function wireCopy() {
  const button = document.querySelector("[data-copy]");
  const input = document.querySelector("#page-url");
  if (!button || !input) return;
  button.addEventListener("click", async () => {
    input.focus();
    input.select();
    try {
      await navigator.clipboard.writeText(input.value);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Select the link and copy it";
    }
  });
}

async function loadConfig() {
  try {
    const response = await fetch("data/config.json", { cache: "no-store" });
    if (!response.ok) throw new Error("config");
    return await response.json();
  } catch {
    return null;
  }
}

function hintFromPage(page) {
  if (!page) return {};
  return {
    layout: page.layout || (page.sheetId ? "card" : ""),
    title: page.title || "",
    tagline: page.tagline || "",
    headerColor: page.headerColor || "",
  };
}

async function showOrg(route, basePath) {
  app.innerHTML = renderLoading();
  const now = Date.now();
  let linksUrl = "";
  let settingsUrl = "";
  let cacheKey = "";
  let example = false;
  let pagePath = "";
  let hint = {};
  const config = await loadConfig();

  if (route.sheetId) {
    const known = (config?.pages || []).find((item) => item.sheetId === route.sheetId);
    const urls = sheetCsvUrls({ id: route.sheetId, published: route.sheetId.startsWith("2PACX-") });
    linksUrl = urls.links;
    settingsUrl = urls.settings;
    cacheKey = `pagelink:v1:sheet:${route.sheetId}`;
    pagePath = known?.slug || `p/${encodeURIComponent(route.sheetId)}`;
    hint = hintFromPage(known);
    example = Boolean(known?.example);
  } else {
    if (!config) {
      app.innerHTML = renderMissing();
      return;
    }
    const page = (config.pages || []).find((item) => item.slug === route.slug);
    if (!page) {
      app.innerHTML = renderMissing();
      return;
    }
    hint = hintFromPage(page);
    if (page.sheetId) {
      const urls = sheetCsvUrls({ id: page.sheetId, published: String(page.sheetId).startsWith("2PACX-") });
      linksUrl = urls.links;
      settingsUrl = urls.settings;
    } else {
      linksUrl = page.links;
      settingsUrl = page.settings;
    }
    example = Boolean(page.example);
    cacheKey = `pagelink:v1:slug:${page.slug}`;
    pagePath = encodeURIComponent(page.slug);
  }

  const loaded = await loadSheetPair({
    linksUrl,
    settingsUrl,
    cacheKey,
    now,
    fetchImpl: fetch,
    store: browserStore(),
  });
  if (loaded.error || !loaded.data) {
    app.innerHTML = renderUpdating(hint);
    document.title = `${hint.title || "Links"} · PageLink`;
    return;
  }

  const pageUrl = joinUrl(location.origin, basePath, pagePath);
  const model = buildPageModel(loaded.data.settingsText, loaded.data.linksText, {
    now,
    pageUrl,
    example,
    stale: loaded.stale,
  });
  if (model.fatal) {
    app.innerHTML = renderUpdating(hint);
    document.title = `${hint.title || "Links"} · PageLink`;
    return;
  }
  if (hint.title && (!model.orgName || model.orgName === "Links")) model.orgName = hint.title;
  if (hint.tagline && !model.tagline) model.tagline = hint.tagline;
  if (hint.headerColor && model.layout === "card" && !model.headerColor) model.headerColor = hint.headerColor;
  model.stale = loaded.stale;
  model.pageUrl = pageUrl;
  model.pagePath = pagePath;
  model.adminPath = `${pagePath}/admin-check`;
  document.title = `${model.orgName} · PageLink`;

  if (route.admin) {
    app.innerHTML = renderAdmin(model);
    document.title = `Problems · ${model.orgName} · PageLink`;
    return;
  }

  try {
    model.qrDataUrl = pngDataUrl(await qrPng(pageUrl));
  } catch {
    model.qrDataUrl = "";
  }
  app.innerHTML = renderPage(model);
  wireCopy();
}

function showHome(basePath) {
  app.innerHTML = renderHome();
  document.title = "PageLink";
  const form = document.querySelector("#setup-form");
  const status = document.querySelector("#setup-status");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.innerHTML = `<p class="loading">Checking the sheet…</p>`;
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    try {
      let config = { pages: [] };
      try {
        const response = await fetch("data/config.json", { cache: "no-store" });
        if (response.ok) config = await response.json();
      } catch {
        config = { pages: [] };
      }
      const result = await submitSetup({
        sheetLink: form.sheet.value,
        slug: form.slug.value,
        config,
        origin: location.origin,
        basePath,
        fetchImpl: fetch,
        now: Date.now(),
      });
      status.innerHTML = renderSetupResult(result);
      wireCopy();
    } catch {
      status.innerHTML = renderSetupResult({
        ok: false,
        message: "PageLink can't read this Sheet. Set sharing to 'anyone with the link can view' and try again.",
      });
    } finally {
      submit.disabled = false;
    }
  });
}

async function boot() {
  const basePath = siteBase();
  const route = parseRoute(location.pathname, basePath);
  const querySheet = sheetIdFromQuery(location.search);
  if (querySheet && route.name === "home") {
    await showOrg({ name: "page", sheetId: querySheet, admin: false }, basePath);
    return;
  }
  if (route.name === "home") {
    showHome(basePath);
    return;
  }
  if (route.name === "notfound") {
    app.innerHTML = renderMissing();
    return;
  }
  await showOrg(route, basePath);
}

boot();
