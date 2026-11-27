import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import vm from "node:vm";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import ExcelJS from "exceljs";
import { FRESH_MS, LAST_GOOD_MS, memoryStore, withCacheBust } from "../js/cache.js";
import { parseCsv } from "../js/csv.js";
import { isActiveOn, todayInTimeZone } from "../js/dates.js";
import { loadSheetPair } from "../js/load.js";
import { CAPTION_BIO, CAPTION_BOOK, EMPTY_MESSAGE, SHARING_ERROR, UPDATING_MESSAGE } from "../js/messages.js";
import { buildPageModel, classifyUrl, isSafeRelativeUrl } from "../js/model.js";
import { parseRoute, sheetIdFromQuery, suggestSlug } from "../js/paths.js";
import { planMonth } from "../js/planner.js";
import { qrPng } from "../js/qr.js";
import { renderAdmin, renderHome, renderLinkPage, renderPage, renderSetupResult, renderUpdating } from "../js/render.js";
import { parseSheetInput, sheetCsvUrls } from "../js/sheets.js";
import { submitSetup } from "../js/setup.js";

const qrSandbox = { module: { exports: {} }, exports: {} };
vm.runInNewContext(readFileSync(new URL("../vendor/qrcode-generator.js", import.meta.url), "utf8"), qrSandbox);
globalThis.qrcode = qrSandbox.module.exports;

const root = new URL("..", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8");

const NOW = new Date("2026-10-20T15:00:00Z");

function settingsCsv(overrides = {}) {
  const values = {
    org_name: "Test Church",
    tagline: "This week",
    phone: "352-555-0148",
    text_number: "352-555-0199",
    logo_url: "",
    accent: "pine",
    timezone: "America/New_York",
    address: "100 Example Ave, Ocala, FL 34470",
    page_url: "https://example.com/test",
    ...overrides,
  };
  return Object.entries(values).map(([key, value]) => {
    const cell = String(value).includes(",") ? `"${value}"` : value;
    return `${key},${cell}`;
  }).join("\n");
}

function linksCsv(rows) {
  return ["title,url,start_date,end_date,pinned,category", ...rows].join("\n");
}

function decodeQr(bytes) {
  const png = PNG.sync.read(Buffer.from(bytes));
  const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return code?.data ?? null;
}

function mockFetch(map) {
  return async (url) => {
    const hit = Object.keys(map).find((key) => url.includes(key));
    if (!hit) return { ok: false, status: 404, async text() { return "<html><body>missing</body></html>"; } };
    const body = map[hit];
    if (body instanceof Error) throw body;
    return { ok: true, status: 200, async text() { return body; } };
  };
}

describe("acceptance", () => {
  test("1. a readable sheet returns a page URL and a QR PNG that shows the three rows", async () => {
    const rows = [
      "Sunday livestream,https://example.com/live,,,Y,livestream",
      "Service times,https://example.com/times,,,N,visit",
      "Plan a visit,https://example.com/visit,,,N,visit",
    ];
    const started = Date.now();
    const result = await submitSetup({
      sheetLink: "https://docs.google.com/spreadsheets/d/abc123sheet/edit#gid=0",
      slug: "grace-ocala",
      config: { pages: [] },
      origin: "https://adamwright721.github.io",
      basePath: "/pagelink/",
      now: NOW,
      fetchImpl: mockFetch({
        "sheet=Links": linksCsv(rows),
        "sheet=Settings": settingsCsv({ org_name: "Grace Example" }),
      }),
    });
    assert.equal(result.ok, true);
    assert.equal(result.created, true);
    assert.ok(Date.now() - started < 30000);
    assert.equal(result.url, "https://adamwright721.github.io/pagelink/p/abc123sheet");
    assert.ok(result.qrPng);
    assert.equal(result.qrPng[0], 0x89);
    assert.equal(decodeQr(result.qrPng), result.url);
    assert.deepEqual(result.model.links.map((link) => link.title), [
      "Sunday livestream",
      "Service times",
      "Plan a visit",
    ]);
    const page = renderPage({ ...result.model, qrDataUrl: result.qrDataUrl, adminPath: "p/abc123sheet/admin-check" });
    assert.match(page, /Sunday livestream/);
    assert.match(page, /Service times/);
    assert.match(page, /Plan a visit/);
    const setupHtml = renderSetupResult(result);
    assert.match(setupHtml, /Your page is ready/);
    assert.match(setupHtml, /data:image\/png/);
  });

  test("2. a new sheet row appears after the 10-minute cache without a republish step", async () => {
    assert.equal(FRESH_MS, 10 * 60 * 1000);
    let version = 1;
    const settings = settingsCsv();
    const fetchImpl = async (url) => ({
      ok: true,
      status: 200,
      async text() {
        if (url.includes("sheet=Settings") || url.includes("settings")) return settings;
        const row = version === 1
          ? "Only one,https://example.com/one,,,N,event"
          : "Only one,https://example.com/one,,,N,event\nAdded later,https://example.com/two,,,N,event";
        return linksCsv([row]);
      },
    });
    const store = memoryStore();
    const t0 = NOW.getTime();
    const first = await loadSheetPair({
      linksUrl: "https://docs.google.com/spreadsheets/d/abc/gviz/tq?tqx=out:csv&sheet=Links",
      settingsUrl: "https://docs.google.com/spreadsheets/d/abc/gviz/tq?tqx=out:csv&sheet=Settings",
      cacheKey: "pagelink:v1:test",
      now: t0,
      fetchImpl,
      store,
    });
    version = 2;
    const during = await loadSheetPair({
      linksUrl: "https://docs.google.com/spreadsheets/d/abc/gviz/tq?tqx=out:csv&sheet=Links",
      settingsUrl: "https://docs.google.com/spreadsheets/d/abc/gviz/tq?tqx=out:csv&sheet=Settings",
      cacheKey: "pagelink:v1:test",
      now: t0 + 9 * 60 * 1000,
      fetchImpl,
      store,
    });
    assert.equal(during.fromCache, true);
    assert.equal(buildPageModel(during.data.settingsText, during.data.linksText, { now: NOW }).links.length, 1);
    const after = await loadSheetPair({
      linksUrl: "https://docs.google.com/spreadsheets/d/abc/gviz/tq?tqx=out:csv&sheet=Links",
      settingsUrl: "https://docs.google.com/spreadsheets/d/abc/gviz/tq?tqx=out:csv&sheet=Settings",
      cacheKey: "pagelink:v1:test",
      now: t0 + FRESH_MS + 1,
      fetchImpl,
      store,
    });
    assert.equal(after.fromCache, false);
    const titles = buildPageModel(after.data.settingsText, after.data.linksText, { now: NOW }).links.map((link) => link.title);
    assert.deepEqual(titles, ["Only one", "Added later"]);
  });

  test("3 and 4. end date yesterday is hidden, start date tomorrow is hidden until that day", () => {
    const csv = linksCsv([
      "Ends yesterday,https://example.com/old,2026-10-01,2026-10-19,N,event",
      "Ends today,https://example.com/today,2026-10-01,2026-10-20,N,event",
      "Starts tomorrow,https://example.com/soon,2026-10-21,2026-10-22,N,event",
      "Starts today,https://example.com/now,2026-10-20,,N,event",
      "Always,https://example.com/always,,,N,event",
    ]);
    const today = buildPageModel(settingsCsv(), csv, { now: NOW });
    assert.deepEqual(today.links.map((link) => link.title), ["Ends today", "Starts today", "Always"]);
    const tomorrow = buildPageModel(settingsCsv(), csv, { now: new Date("2026-10-21T15:00:00Z") });
    assert.ok(tomorrow.links.some((link) => link.title === "Starts tomorrow"));
    assert.ok(!tomorrow.links.some((link) => link.title === "Ends yesterday"));
    assert.equal(isActiveOn("2026-10-21", "2026-10-22", "2026-10-20"), false);
    assert.equal(isActiveOn("2026-10-21", "2026-10-22", "2026-10-21"), true);
  });

  test("timezone comes from Settings and defaults to America/New_York", () => {
    const csv = linksCsv(["Night,https://example.com/night,2026-10-19,2026-10-19,N,event"]);
    const justAfterMidnightEast = new Date("2026-10-20T04:30:00Z");
    const stillYesterdayEast = new Date("2026-10-20T03:30:00Z");
    assert.equal(todayInTimeZone("America/New_York", justAfterMidnightEast), "2026-10-20");
    assert.equal(todayInTimeZone("America/Chicago", justAfterMidnightEast), "2026-10-19");
    const hiddenInNewYork = buildPageModel(settingsCsv({ timezone: "America/New_York" }), csv, { now: justAfterMidnightEast });
    const shownInChicago = buildPageModel(settingsCsv({ timezone: "America/Chicago" }), csv, { now: justAfterMidnightEast });
    const shownBeforeMidnight = buildPageModel(settingsCsv(), csv, { now: stillYesterdayEast });
    assert.equal(hiddenInNewYork.links.length, 0);
    assert.equal(shownInChicago.links.length, 1);
    assert.equal(shownBeforeMidnight.links.length, 1);
    assert.equal(buildPageModel(settingsCsv({ timezone: "Not/AZone" }), csv, { now: justAfterMidnightEast }).timezone, "Not/AZone");
    assert.equal(buildPageModel(settingsCsv({ timezone: "Not/AZone" }), csv, { now: justAfterMidnightEast }).links.length, 0);
  });

  test("5. pinned rows sort above unpinned rows, then by start date", () => {
    const model = buildPageModel(settingsCsv(), linksCsv([
      "Early,https://example.com/a,2026-10-01,,N,event",
      "Later pinned,https://example.com/b,2026-10-20,,Y,event",
      "Early pinned,https://example.com/c,2026-10-05,,yes,event",
      "Always,https://example.com/d,,,N,event",
      "Mid,https://example.com/e,2026-10-03,,N,event",
    ]), { now: NOW });
    assert.deepEqual(model.links.map((link) => link.title), [
      "Early pinned",
      "Later pinned",
      "Early",
      "Mid",
      "Always",
    ]);
  });

  test("6. javascript and other schemes are skipped and listed under Problems", () => {
    const model = buildPageModel(settingsCsv(), linksCsv([
      "Fine,https://example.com/ok,,,N,event",
      "Sneaky button,javascript:alert(1),,,N,event",
      "Upper,JavaScript:alert(1),,,N,event",
      "Data,data:text/html,hi,,,N,event",
      "File,file:///etc/passwd,,,N,event",
      "Script,vbscript:msg,,,N,event",
    ]), { now: NOW });
    assert.deepEqual(model.links.map((link) => link.title), ["Fine"]);
    const admin = renderAdmin({ ...model, pagePath: "example" });
    assert.match(admin, /Problems/);
    assert.match(admin, /Sneaky button/);
    assert.match(admin, /URL must start with http, https, tel, or sms/);
    assert.match(admin, /doesn't change the sheet or the page/);
    assert.doesNotMatch(admin, /href="javascript:/i);
    const page = renderPage(model);
    assert.doesNotMatch(page, /Sneaky button/);
    assert.doesNotMatch(page, /href="javascript:/i);
    assert.doesNotMatch(page, /href="data:/i);
  });

  test("7. Call and Text use tel and sms, and Directions uses the address", () => {
    const model = buildPageModel(settingsCsv(), linksCsv(["Visit,https://example.com/visit,,,N,visit"]), { now: NOW });
    const page = renderPage(model);
    assert.match(page, /href="tel:3525550148"/);
    assert.match(page, /href="sms:3525550199"/);
    assert.match(page, />Call</);
    assert.match(page, />Text</);
    assert.match(page, />Directions</);
    assert.match(page, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=/);
    const bare = buildPageModel(settingsCsv({ phone: "", text_number: "", address: "" }), linksCsv(["Visit,https://example.com/visit,,,N,visit"]), { now: NOW });
    const barePage = renderPage(bare);
    assert.doesNotMatch(barePage, /href="tel:/);
    assert.doesNotMatch(barePage, /href="sms:/);
    assert.doesNotMatch(barePage, />Directions</);
  });

  test("8. a private sheet shows the sharing instruction and creates no page", async () => {
    for (const fetchImpl of [
      async () => ({ ok: false, status: 401, async text() { return ""; } }),
      async () => ({ ok: true, status: 200, async text() { return "<!DOCTYPE html><html><body>Sign in</body></html>"; } }),
    ]) {
      const result = await submitSetup({
        sheetLink: "https://docs.google.com/spreadsheets/d/privateSheetId/edit",
        slug: "grace",
        config: { pages: [] },
        origin: "https://adamwright721.github.io",
        basePath: "/pagelink/",
        fetchImpl,
        now: NOW,
      });
      assert.equal(result.ok, false);
      assert.equal(result.created, false);
      assert.equal(result.message, SHARING_ERROR);
      assert.equal(result.url, undefined);
      assert.equal(result.qrPng, undefined);
      const html = renderSetupResult(result);
      assert.match(html, /PageLink can&#39;t read this Sheet\. Set sharing to &#39;anyone with the link can view&#39; and try again\./);
      assert.doesNotMatch(html, /data:image\/png/);
      assert.doesNotMatch(html, /\/p\/privateSheetId/);
    }
  });

  test("9 and 10. planner counts this month's Y rows, warns on a third, and writes captions for N", () => {
    const rows = [
      { date: "2026-10-02", post_idea: "one", has_direct_link: "Y" },
      { date: "2026-10-10", post_idea: "two", has_direct_link: "y" },
      { date: "2026-09-30", post_idea: "last month", has_direct_link: "Y" },
      { date: "2026-10-18", post_idea: "caption me", has_direct_link: "N" },
      { date: "", post_idea: "blank", has_direct_link: "" },
    ];
    const under = planMonth(rows, "2026-10-20", "https://example.com/grace");
    assert.equal(under.used, 2);
    assert.equal(under.usage, "link posts used this month: 2 of 2");
    assert.equal(under.warning, "");
    const third = planMonth([...rows, { date: "2026-10-19", post_idea: "third", has_direct_link: "Y" }], "2026-10-20", "https://example.com/grace");
    assert.equal(third.used, 3);
    assert.equal(third.warning, "3 of 2 link posts planned");
    assert.equal(third.usage, "link posts used this month: 3 of 2");
    const captions = third.rows.find((row) => row.post_idea === "caption me").captions;
    assert.equal(captions.length, 3);
    assert.equal(captions[0], CAPTION_BIO);
    assert.equal(captions[1], CAPTION_BOOK);
    assert.equal(captions[2], "https://example.com/grace");
    assert.deepEqual(third.rows.find((row) => row.post_idea === "one").captions, []);
    assert.deepEqual(third.rows.find((row) => row.post_idea === "blank").captions, []);
  });

  test("11. the QR PNG decodes to the page URL", async () => {
    const url = "https://adamwright721.github.io/pagelink/example";
    const png = await qrPng(url);
    assert.equal(decodeQr(png), url);
  });

  test("12 and 13. the stylesheet meets the phone size rules and the site sets no tracking", () => {
    const css = read("css/styles.css");
    assert.match(css, /min-height:\s*48px/);
    assert.match(css, /overflow-x:\s*hidden/);
    assert.match(css, /box-sizing:\s*border-box/);
    const files = [
      "index.html", "404.html", "css/styles.css", "js/app.js", "js/render.js", "js/setup.js",
      "js/model.js", "js/load.js", "js/sheets.js", "js/qr.js", "vendor/qrcode-generator.js",
    ];
    const banned = [
      "google-analytics", "googletagmanager", "facebook.net", "doubleclick", "plausible",
      "segment.com", "hotjar", "mixpanel", "document.cookie", "facebook.com/tr",
    ];
    for (const file of files) {
      const source = read(file);
      for (const token of banned) {
        assert.equal(source.toLowerCase().includes(token), false, `${file} contains ${token}`);
      }
    }
  });

  test("14. a sheet edit changes the livestream link with no PageLink account", () => {
    const first = buildPageModel(settingsCsv(), linksCsv(["Sunday livestream,https://example.com/live-a,,,Y,livestream"]), { now: NOW });
    const second = buildPageModel(settingsCsv(), linksCsv(["Sunday livestream,https://example.com/live-b,,,Y,livestream"]), { now: NOW });
    assert.equal(first.links[0].href, "https://example.com/live-a");
    assert.equal(second.links[0].href, "https://example.com/live-b");
    const html = renderPage(second);
    assert.match(html, /https:\/\/example\.com\/live-b/);
    assert.doesNotMatch(html, /password|sign in|log in/i);
  });

  test("0 active rows still shows the header and an empty note", () => {
    const model = buildPageModel(settingsCsv({ org_name: "Quiet Chapel" }), "title,url,start_date,end_date,pinned,category\n", { now: NOW });
    assert.equal(model.links.length, 0);
    assert.equal(model.emptyMessage, EMPTY_MESSAGE);
    const html = renderPage(model);
    assert.match(html, /Quiet Chapel/);
    assert.match(html, /No links this week/);
    assert.match(html, /href="tel:3525550148"/);
  });

  test("more than 30 active rows keeps the first 30 and notes the overflow", () => {
    const rows = Array.from({ length: 35 }, (_, index) => `Link ${index + 1},https://example.com/${index + 1},,,N,event`);
    const model = buildPageModel(settingsCsv(), linksCsv(rows), { now: NOW });
    assert.equal(model.links.length, 30);
    assert.equal(model.links[0].title, "Link 1");
    assert.equal(model.links[29].title, "Link 30");
    assert.equal(model.overflow, 5);
    assert.ok(model.problems.some((problem) => problem.message.includes("35 active links; showing the first 30")));
    assert.match(renderPage(model), /Showing the first 30 links/);
  });

  test("duplicate slug suggests slug-2 and does not claim the taken address", async () => {
    const result = await submitSetup({
      sheetLink: "https://docs.google.com/spreadsheets/d/newSheetId/edit",
      slug: "Grace",
      config: { pages: [{ slug: "grace", links: "local.csv", settings: "local-settings.csv" }] },
      origin: "https://adamwright721.github.io",
      basePath: "/pagelink/",
      now: NOW,
      fetchImpl: mockFetch({
        "sheet=Links": linksCsv(["Hello,https://example.com/hello,,,N,event"]),
        "sheet=Settings": settingsCsv(),
      }),
    });
    assert.equal(result.suggestedSlug, "grace-2");
    assert.match(result.slugNote, /That address is taken\. Use grace-2\./);
    assert.equal(result.url, "https://adamwright721.github.io/pagelink/p/newSheetId");
    assert.equal(suggestSlug("grace", new Set(["grace", "grace-2"])), "grace-3");
  });

  test("a failed fetch keeps the last good copy for 24 hours, then shows the neutral message", async () => {
    assert.equal(LAST_GOOD_MS, 24 * 60 * 60 * 1000);
    const settings = settingsCsv();
    const links = linksCsv(["Saved,https://example.com/saved,,,N,event"]);
    const store = memoryStore({
      key: { data: { settingsText: settings, linksText: links }, fetchedAt: NOW.getTime() - 60 * 60 * 1000 },
    });
    const freshEnough = await loadSheetPair({
      linksUrl: "https://docs.google.com/sheet.csv",
      settingsUrl: "https://docs.google.com/settings.csv",
      cacheKey: "key",
      now: NOW.getTime(),
      fetchImpl: async () => ({ ok: false, status: 403, async text() { return "<html></html>"; } }),
      store,
    });
    assert.equal(freshEnough.stale, true);
    assert.equal(buildPageModel(freshEnough.data.settingsText, freshEnough.data.linksText, { now: NOW }).links[0].title, "Saved");
    const expired = memoryStore({
      key: { data: { settingsText: settings, linksText: links }, fetchedAt: NOW.getTime() - LAST_GOOD_MS - 1000 },
    });
    const tooOld = await loadSheetPair({
      linksUrl: "https://docs.google.com/sheet.csv",
      settingsUrl: "https://docs.google.com/settings.csv",
      cacheKey: "key",
      now: NOW.getTime(),
      fetchImpl: async () => { throw new Error("offline"); },
      store: expired,
    });
    assert.ok(tooOld.error);
    assert.match(renderUpdating(), new RegExp(UPDATING_MESSAGE));
  });

  test("sheet HTML is escaped and bad rows in the EXAMPLE demo stay off the public page", () => {
    const model = buildPageModel(settingsCsv({ org_name: "Safe" }), linksCsv([
      `<img src=x onerror=alert(1)>,https://example.com/a?b=1&c=2,,,N,event`,
    ]), { now: NOW });
    const html = renderPage(model);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.doesNotMatch(html, /<img src=x/);
    assert.match(html, /b=1&amp;c=2/);

    const example = buildPageModel(read("data/example/settings.csv"), read("data/example/links.csv"), { now: new Date(), example: true });
    assert.equal(example.example, true);
    assert.match(example.orgName, /EXAMPLE/);
    assert.deepEqual(example.links.map((link) => link.title), ["Sunday livestream", "Service times", "Plan a visit"]);
    assert.equal(example.links[0].pinned, true);
    const publicHtml = renderPage(example);
    assert.match(publicHtml, /EXAMPLE/);
    assert.doesNotMatch(publicHtml, /Sneaky button/);
    assert.doesNotMatch(publicHtml, /Old picnic/);
    assert.doesNotMatch(publicHtml, /Youth weekend/);
    const admin = renderAdmin(example);
    assert.match(admin, /Sneaky button/);
    assert.match(admin, /missing title/);
    const config = JSON.parse(read("data/config.json"));
    assert.equal(config.pages[0].slug, "example");
    assert.equal(config.pages[0].example, true);
  });

  test("GitHub Pages routes keep the repository prefix and the two HTML files agree", () => {
    assert.deepEqual(parseRoute("/pagelink/example", "/pagelink/"), { name: "page", slug: "example", admin: false });
    assert.deepEqual(parseRoute("/pagelink/example/admin-check", "/pagelink/"), { name: "page", slug: "example", admin: true });
    assert.deepEqual(parseRoute("/pagelink/p/abc123/admin-check", "/pagelink/"), { name: "page", sheetId: "abc123", admin: true });
    assert.deepEqual(parseRoute("/example", "/"), { name: "page", slug: "example", admin: false });
    assert.equal(parseRoute("/pagelink/", "/pagelink/").name, "home");
    const index = read("index.html");
    const missing = read("404.html");
    assert.equal(index.match(/var REPO_NAME = "([^"]*)"/)[1], missing.match(/var REPO_NAME = "([^"]*)"/)[1]);
    assert.match(index, /Content-Security-Policy/);
    assert.match(read("README.md"), /Anyone with the link/);
  });

  test("published and edit links become the right CSV urls", () => {
    const edit = parseSheetInput("https://docs.google.com/spreadsheets/d/abc_DEF-123/edit?usp=sharing");
    assert.equal(edit.published, false);
    assert.match(sheetCsvUrls(edit).links, /\/spreadsheets\/d\/abc_DEF-123\/gviz\/tq\?tqx=out:csv&sheet=Links/);
    const pub = parseSheetInput("https://docs.google.com/spreadsheets/d/e/2PACX-abc/pubhtml");
    assert.equal(pub.published, true);
    assert.match(sheetCsvUrls(pub).settings, /\/spreadsheets\/d\/e\/2PACX-abc\/pub\?output=csv/);
    assert.match(sheetCsvUrls(pub).settings, /sheet=Settings/);
    assert.equal(parseSheetInput("https://facebook.com/mypage").ok, false);
    assert.equal(parseSheetInput("http://docs.google.com/spreadsheets/d/abc/edit").ok, false);
  });

  test("csv parser keeps quoted commas and newlines", () => {
    const rows = parseCsv('title,address\n"Hello, friend","Line 1\nLine 2"\n');
    assert.deepEqual(rows, [["title", "address"], ["Hello, friend", "Line 1\nLine 2"]]);
    assert.deepEqual(parseCsv("\uFEFFa,b\n1,2\n"), [["a", "b"], ["1", "2"]]);
  });

  test("cache bust bucket changes at 10 minutes", () => {
    const early = withCacheBust("https://example.com/a?x=1", 0);
    const same = withCacheBust("https://example.com/a?x=1", FRESH_MS - 1);
    const next = withCacheBust("https://example.com/a?x=1", FRESH_MS);
    assert.equal(early, same);
    assert.notEqual(early, next);
  });
});

describe("sheet template", () => {
  for (const file of ["template/pagelink-church.xlsx", "template/pagelink-service.xlsx"]) {
    test(`${file} has planner warning, captions, and setup instructions`, async () => {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(new URL(`../${file}`, import.meta.url));
      for (const name of ["Instructions", "Settings", "Links", "Planner"]) {
        assert.ok(workbook.getWorksheet(name), name);
      }
      const planner = workbook.getWorksheet("Planner");
      assert.match(planner.getCell("A1").value.formula, /link posts used this month:/);
      assert.match(planner.getCell("B1").value.formula, /COUNTIFS/);
      assert.match(planner.getCell("C1").value.formula, /of 2 link posts planned/);
      assert.match(planner.getCell("D4").value.formula, new RegExp(CAPTION_BIO.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.match(planner.getCell("E4").value.formula, new RegExp(CAPTION_BOOK.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.match(planner.getCell("F4").value.formula, /page_url/);
      const formatting = planner.conditionalFormattings || [];
      assert.ok(formatting.length >= 1, "conditional formatting is present");
      const ruleText = JSON.stringify(formatting);
      assert.match(ruleText, /B1>2|\$B\$1>2/);
      const instructions = workbook.getWorksheet("Instructions").getColumn(1).values.join("\n");
      assert.match(instructions, /Anyone with the link/);
      assert.match(instructions, /Viewer/);
      assert.match(instructions, /admin-check/);
      assert.match(instructions, /does not post to Facebook|does not contact Facebook|never posts/);
      assert.match(instructions, /YYYY-MM-DD/);
      assert.match(instructions, /pine, navy, or ember/);
      const settings = workbook.getWorksheet("Settings");
      const names = settings.getColumn(1).values.map((value) => String(value ?? ""));
      assert.ok(names.includes("org_name"));
      assert.ok(names.includes("page_url"));
      const links = workbook.getWorksheet("Links");
      assert.deepEqual(
        [1, 2, 3, 4, 5, 6].map((column) => links.getRow(1).getCell(column).value),
        ["title", "url", "start_date", "end_date", "pinned", "category"],
      );
    });
  }

  test("the two templates are labeled EXAMPLE and differ by audience", async () => {
    const church = new ExcelJS.Workbook();
    const service = new ExcelJS.Workbook();
    await church.xlsx.readFile(new URL("../template/pagelink-church.xlsx", import.meta.url));
    await service.xlsx.readFile(new URL("../template/pagelink-service.xlsx", import.meta.url));
    assert.equal(church.getWorksheet("Settings").getCell("B2").value, "EXAMPLE Community Church");
    assert.equal(service.getWorksheet("Settings").getCell("B2").value, "EXAMPLE Softwash");
    assert.match(String(church.getWorksheet("Links").getCell("A2").value), /EXAMPLE/);
    assert.match(String(service.getWorksheet("Links").getCell("A2").value), /EXAMPLE/);
    assert.equal(church.getWorksheet("Settings").getCell("B7").value, "pine");
    assert.equal(service.getWorksheet("Settings").getCell("B7").value, "ember");
  });
});

test("Memorial Baptist sheet rows hide FALSE, sort by Order, and use the navy link layout", () => {
  const settings = [
    "Key,Value",
    "Title,Memorial Baptist Church",
    "Tagline,You're among friends.",
    'Address,"100 Church St, Ocala, FL"',
    "Phone,352-555-0142",
    "HeaderColor,#223855",
    "LogoURL,https://example.com/logo.png",
    "Website,https://memorial.example",
    "Email,office@example.com",
  ].join("\n");
  const links = [
    "Order,Show,Label,Subtitle,URL,Icon",
    "2,TRUE,Watch,Sunday service,https://example.com/watch,play",
    "1,TRUE,Visit,Come see us,https://example.com/visit,map",
    "3,FALSE,Hidden row,Secret,https://example.com/hidden,heart",
    "4,TRUE,Bad button,nope,javascript:alert(1),message",
  ].join("\n");
  const model = buildPageModel(settings, links, { now: NOW });
  assert.equal(model.layout, "card");
  assert.equal(model.orgName, "Memorial Baptist Church");
  assert.equal(model.tagline, "You're among friends.");
  assert.equal(model.headerColor, "#223855");
  assert.equal(model.logoUrl, "https://example.com/logo.png");
  assert.equal(model.phoneHref, "tel:3525550142");
  assert.match(model.directionsHref, /google\.com\/maps/);
  assert.deepEqual(model.links.map((link) => link.title), ["Visit", "Watch"]);
  assert.equal(model.links[0].icon, "map");
  assert.equal(model.links[0].subtitle, "Come see us");
  const html = renderPage(model);
  assert.match(html, /Made with PageLink/);
  assert.match(html, /among friends/);
  assert.match(html, /#223855/);
  assert.match(html, /class="tap"/);
  assert.doesNotMatch(html, /Hidden row/);
  assert.doesNotMatch(html, /href="javascript:/i);
  const fallback = renderUpdating({
    layout: "card",
    title: "Memorial Baptist Church",
    tagline: "You're among friends.",
    headerColor: "#223855",
  });
  assert.match(fallback, /Links are loading \/ unavailable/);
  assert.match(fallback, /Memorial Baptist Church/);
  assert.match(fallback, /Made with PageLink/);
  assert.equal(fallback.includes("Hidden row"), false);
  assert.equal(renderLinkPage(model).includes("Visit"), true);
});

test("a mailto link on a card sheet is kept", () => {
  const model = buildPageModel(
    "Title,Church\n",
    "Order,Show,Label,Subtitle,URL,Icon\n1,TRUE,Email,,mailto:office@example.com,email\n",
    { now: NOW },
  );
  assert.equal(model.links[0].href, "mailto:office@example.com");
  assert.equal(model.links[0].icon, "email");
});

test("card pages can use a local data/ file URL, such as a vCard or logo", () => {
  assert.equal(isSafeRelativeUrl("data/demo/card.vcf"), true);
  assert.equal(isSafeRelativeUrl("assets/logo.png"), true);
  assert.equal(isSafeRelativeUrl("data:text/html,alert(1)"), false);
  assert.equal(isSafeRelativeUrl("../secrets.vcf"), false);
  assert.equal(classifyUrl("javascript:alert(1)").ok, false);
  const model = buildPageModel(
    "Title,Biz\nLogoURL,data/demo/logo.png\n",
    "Order,Show,Label,Subtitle,URL,Icon\n1,TRUE,Save contact,,data/demo/card.vcf,contact\n",
    { now: NOW },
  );
  assert.equal(model.layout, "card");
  assert.equal(model.logoUrl, "data/demo/logo.png");
  assert.equal(model.links[0].href, "data/demo/card.vcf");
  assert.equal(model.links[0].icon, "contact");
  assert.match(renderPage(model), /href="data\/demo\/card\.vcf"/);
});

test("the aw-softwash instance reads local CSV files and shows all ten buttons, with no street address", () => {
  const config = JSON.parse(read("data/config.json"));
  const church = config.pages.find((page) => page.slug === "memorial-baptist");
  assert.equal(church.sheetId, "1EMX9zQYWu5XymeVWwLBFmxnTp6Gajq7tK05byHkjHHs");
  const page = config.pages.find((item) => item.slug === "aw-softwash");
  assert.ok(page);
  assert.equal(page.sheetId, undefined);
  assert.equal(page.layout, "card");
  assert.equal(page.headerColor, "#143D66");
  assert.equal(page.links, "data/aw-softwash/links.csv");
  assert.equal(page.settings, "data/aw-softwash/settings.csv");
  const model = buildPageModel(read(page.settings), read(page.links), { now: NOW });
  assert.equal(model.layout, "card");
  assert.equal(model.orgName, "A&W Softwash, LLC");
  assert.equal(model.tagline, "Soft washing for roofs, houses, driveways and pavers.");
  assert.equal(model.serviceArea, "Serving Ocala, Belleview & Marion County, FL.");
  assert.equal(model.headerColor, "#143D66");
  assert.equal(model.logoUrl, "data/aw-softwash/logo.png");
  assert.equal(model.address, "");
  assert.equal(model.phoneHref, "");
  assert.equal(model.directionsHref, "");
  assert.deepEqual(model.links.map((link) => link.title), [
    "Call (352) 239-0534",
    "Text (352) 755-5519",
    "Save contact",
    "Email",
    "Facebook",
    "Instagram",
    "TikTok",
    "YouTube",
    "Website",
    "Free estimate",
  ]);
  assert.equal(model.links[0].href, "tel:+13522390534");
  assert.equal(model.links[1].href, "sms:+13527555519");
  assert.equal(model.links[1].subtitle, "Texting only");
  assert.equal(model.links[2].href, "data/aw-softwash/Adam-Wright-AW-Softwash.vcf");
  assert.equal(model.links[3].href, "mailto:info@awsoftwash.com");
  assert.equal(model.links[9].href, "https://zolato.ai/f/k3O9w2vwu11uFL2uZp4bq5NG");
  const html = renderPage(model);
  assert.match(html, /Serving Ocala, Belleview &amp; Marion County, FL\./);
  assert.match(html, /zolato\.ai\/f\/k3O9w2vwu11uFL2uZp4bq5NG/);
  assert.match(html, /Adam-Wright-AW-Softwash\.vcf/);
  assert.doesNotMatch(html, /3121/);
  assert.doesNotMatch(html, /103rd/);
  assert.doesNotMatch(html, /34480/);
  assert.equal((html.match(/class="tap"/g) || []).length, 10);
});

test("the memorial-baptist instance points at the church sheet and accepts ?sheet=", () => {
  const config = JSON.parse(read("data/config.json"));
  const church = config.pages.find((page) => page.slug === "memorial-baptist");
  assert.equal(church.sheetId, "1EMX9zQYWu5XymeVWwLBFmxnTp6Gajq7tK05byHkjHHs");
  assert.equal(church.layout, "card");
  assert.equal(church.headerColor, "#223855");
  const urls = sheetCsvUrls({ id: church.sheetId, published: false });
  assert.match(urls.links, /gviz\/tq\?tqx=out:csv&sheet=Links/);
  assert.match(urls.settings, /sheet=Settings/);
  assert.equal(sheetIdFromQuery("?sheet=1EMX9zQYWu5XymeVWwLBFmxnTp6Gajq7tK05byHkjHHs"), church.sheetId);
  assert.equal(sheetIdFromQuery("?/memorial-baptist"), "");
});

test("the home page and README tell a volunteer how to share the sheet", () => {
  const home = renderHome();
  assert.match(home, /Anyone with the link/);
  assert.match(home, /Viewer/);
  assert.match(home, /Create my page/);
  assert.match(home, /pagelink-church\.xlsx/);
  assert.match(home, /pagelink-service\.xlsx/);
  assert.match(home, /No links this week|10 minutes/);
  const readme = read("README.md");
  assert.match(readme, /10 minutes/);
  assert.match(readme, /Anyone with the link/);
  assert.match(readme, /GitHub Pages/);
  assert.match(readme, /adamwright721/);
  assert.match(readme, /title/);
  assert.match(readme, /pinned/);
  assert.match(readme, /admin-check/);
  assert.match(readme, /America\/New_York/);
  assert.match(readme, /Publish to web/);
});
