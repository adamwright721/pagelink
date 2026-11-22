import { SHARING_ERROR } from "./messages.js";

export function parseSheetInput(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return { ok: false, kind: "empty" };
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, kind: "notaurl" };
  }
  if (url.protocol !== "https:" || url.hostname !== "docs.google.com") {
    return { ok: false, kind: "notsheet" };
  }
  const published = url.pathname.match(/\/spreadsheets\/d\/e\/([a-zA-Z0-9-_]+)/);
  if (published) return { ok: true, id: published[1], published: true };
  const documentId = url.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (documentId) return { ok: true, id: documentId[1], published: false };
  return { ok: false, kind: "notsheet" };
}

export function sheetCsvUrls(parsed) {
  if (parsed.published) {
    const base = `https://docs.google.com/spreadsheets/d/e/${parsed.id}/pub?output=csv&single=true&sheet=`;
    return {
      links: `${base}${encodeURIComponent("Links")}`,
      settings: `${base}${encodeURIComponent("Settings")}`,
    };
  }
  const base = `https://docs.google.com/spreadsheets/d/${parsed.id}/gviz/tq?tqx=out:csv&sheet=`;
  return {
    links: `${base}${encodeURIComponent("Links")}`,
    settings: `${base}${encodeURIComponent("Settings")}`,
  };
}

export function looksLikeCsv(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return false;
  if (/^<!doctype html/i.test(trimmed) || /^<html/i.test(trimmed)) return false;
  if (trimmed.includes("<html") && trimmed.includes("<body")) return false;
  return true;
}

export async function fetchCsv(fetchImpl, url, { timeoutMs = 15000 } = {}) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetchImpl(url, {
      cache: "no-store",
      redirect: "follow",
      referrerPolicy: "no-referrer",
      signal: controller?.signal,
    });
    const finalUrl = String(response.url || url);
    if (!response.ok || /accounts\.google\.com|ServiceLogin/i.test(finalUrl)) {
      const error = new Error(`status ${response.status}`);
      error.code = "unread";
      throw error;
    }
    const text = await response.text();
    if (!looksLikeCsv(text)) {
      const error = new Error("not csv");
      error.code = "unread";
      throw error;
    }
    return text;
  } catch (error) {
    if (error?.code === "unread") throw error;
    const wrapped = new Error(SHARING_ERROR);
    wrapped.code = "unread";
    throw wrapped;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
