import { iconSvg } from "./icons.js";
import { EMPTY_MESSAGE, UPDATING_MESSAGE } from "./messages.js";
import { sanitizeColor } from "./model.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shell(title, body, { home = false } = {}) {
  return `<div class="wrap">
    <a class="brand" href="./">PageLink</a>
    ${home ? "" : ""}
    ${body}
  </div>`;
}

function linkList(links) {
  if (!links.length) return `<p class="empty">${EMPTY_MESSAGE}</p>`;
  const items = links.map((link) => {
    const category = link.category
      ? `<span class="category">${escapeHtml(link.category)}</span>`
      : "";
    return `<li>
      <a href="${escapeHtml(link.href)}" rel="noopener noreferrer">
        ${category}
        <span class="title">${escapeHtml(link.title)}</span>
      </a>
    </li>`;
  }).join("");
  return `<ul class="links">${items}</ul>`;
}

function actions(model) {
  const buttons = [];
  if (model.phoneHref) buttons.push(`<a class="action" href="${escapeHtml(model.phoneHref)}">Call</a>`);
  if (model.textHref) buttons.push(`<a class="action" href="${escapeHtml(model.textHref)}">Text</a>`);
  if (model.directionsHref) {
    buttons.push(`<a class="action" href="${escapeHtml(model.directionsHref)}" rel="noopener noreferrer">Directions</a>`);
  }
  if (!buttons.length) return "";
  return `<nav class="actions" aria-label="Contact">${buttons.join("")}</nav>`;
}

function exampleBanner(model) {
  if (!model.example) return "";
  return `<p class="example-flag">EXAMPLE</p>
    <p class="example-note">Sample data for a made-up organization. Not a real church or business.</p>`;
}

function qrBlock(model) {
  if (!model.qrDataUrl || !model.pageUrl) return "";
  const fileName = `${(model.orgName || "pagelink").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "pagelink"}-qr.png`;
  return `<section class="qr">
    <h2>QR code</h2>
    <img class="qr-img" alt="QR code that opens this page" src="${model.qrDataUrl}" width="220" height="220">
    <a class="action" download="${escapeHtml(fileName)}" href="${model.qrDataUrl}">Download QR code</a>
    <p class="fine">Page link</p>
    <input class="url" id="page-url" readonly value="${escapeHtml(model.pageUrl)}">
    <button type="button" class="action secondary" data-copy>Copy page link</button>
  </section>`;
}

export function renderLoading() {
  return shell("", `<article class="card" aria-busy="true"><p class="loading">Loading this week's links…</p></article>`);
}

export function renderUpdating(hint = {}) {
  if (hint.layout === "card") {
    return renderLinkPage({
      unavailable: true,
      orgName: hint.title || "Links",
      tagline: hint.tagline || "",
      headerColor: sanitizeColor(hint.headerColor),
      logoUrl: "",
      address: "",
      phoneDisplay: "",
      phoneHref: "",
      directionsHref: "",
      emailHref: "",
      websiteHref: "",
      links: [],
    });
  }
  return shell("", `<article class="card accent-pine" data-state="updating">
    <h1>${UPDATING_MESSAGE}</h1>
    <p class="tagline">The sheet could not be read just now. If you own it, check that sharing is still set to anyone with the link can view.</p>
    <p><a class="text-link" href="./">Back to setup</a></p>
  </article>`);
}

export function renderMissing() {
  return shell("", `<article class="card">
    <h1>No page is using this address.</h1>
    <p class="tagline">Check the link, or make a page from your own Google Sheet.</p>
    <p><a class="action" href="./">Set up a page</a></p>
  </article>`);
}

function initials(name) {
  const parts = String(name ?? "").split(/\s+/).filter(Boolean);
  const letters = `${parts[0]?.[0] || ""}${parts[1]?.[0] || ""}`.toUpperCase();
  return letters || "•";
}

function tapLink({ href, icon, title, subtitle, external = false }) {
  const rel = external ? ` rel="noopener noreferrer"` : "";
  const sub = subtitle ? `<span class="tap-sub">${escapeHtml(subtitle)}</span>` : "";
  return `<a class="tap" href="${escapeHtml(href)}"${rel}>
    <span class="ico-wrap">${iconSvg(icon)}</span>
    <span class="tap-copy"><span class="title">${escapeHtml(title)}</span>${sub}</span>
  </a>`;
}

export function renderLinkPage(model) {
  const color = sanitizeColor(model.headerColor);
  const links = model.links || [];
  const hasEmailLink = links.some((link) => link.icon === "email" || String(link.href).startsWith("mailto:"));
  const logo = model.logoUrl
    ? `<img class="linklogo" alt="" src="${escapeHtml(model.logoUrl)}" referrerpolicy="no-referrer" onerror="this.remove()">`
    : `<div class="mark"><span class="initials">${escapeHtml(initials(model.orgName))}</span></div>`;
  const taps = [];
  if (model.directionsHref && model.address) {
    taps.push(tapLink({
      href: model.directionsHref,
      icon: "map",
      title: model.address,
      subtitle: "Open in Maps",
      external: true,
    }));
  }
  if (model.phoneHref) {
    taps.push(tapLink({
      href: model.phoneHref,
      icon: "phone",
      title: model.phoneDisplay || "Call",
      subtitle: "Tap to call",
    }));
  }
  if (model.emailHref && !hasEmailLink) {
    taps.push(tapLink({
      href: model.emailHref,
      icon: "email",
      title: "Email",
      subtitle: model.email,
    }));
  }
  if (model.websiteHref) {
    taps.push(tapLink({
      href: model.websiteHref,
      icon: "website",
      title: "Website",
      subtitle: model.websiteHref.replace(/^https?:\/\//, ""),
      external: true,
    }));
  }
  for (const link of links) {
    taps.push(tapLink({
      href: link.href,
      icon: link.icon,
      title: link.title,
      subtitle: link.subtitle,
      external: link.href.startsWith("http"),
    }));
  }
  const status = model.unavailable
    ? `<p class="linkstatus">${UPDATING_MESSAGE}</p>
      <p class="fine">Share the Google Sheet as anyone with the link, Viewer. The buttons fill in after that. Nothing else has to be published.</p>`
    : "";
  const empty = !model.unavailable && taps.length === 0 ? `<p class="empty">${EMPTY_MESSAGE}</p>` : "";
  const stale = model.stale ? `<p class="stale">Showing the last saved links.</p>` : "";
  return `<div class="linkpage" data-state="${model.unavailable ? "updating" : "ready"}" style="--header:${escapeHtml(color)}">
    <header class="linkhead">
      ${logo}
      <h1>${escapeHtml(model.orgName)}</h1>
      ${model.tagline ? `<p class="linktag">${escapeHtml(model.tagline)}</p>` : ""}
      ${model.serviceArea ? `<p class="linkarea">${escapeHtml(model.serviceArea)}</p>` : ""}
    </header>
    <div class="linkbody">
      ${stale}
      ${status}
      ${taps.length ? `<nav class="taps" aria-label="Links">${taps.join("")}</nav>` : ""}
      ${empty}
    </div>
    <footer class="madewith"><a href="./">Made with PageLink</a></footer>
  </div>`;
}

export function renderPage(model) {
  if (model.layout === "card") return renderLinkPage(model);
  const logo = model.logoUrl
    ? `<img class="logo" alt="" src="${escapeHtml(model.logoUrl)}" referrerpolicy="no-referrer">`
    : "";
  const stale = model.stale ? `<p class="stale">Showing the last saved links.</p>` : "";
  const overflow = model.overflow > 0 ? `<p class="overflow">Showing the first 30 links.</p>` : "";
  const adminHref = model.adminPath ? escapeHtml(model.adminPath) : "";
  const admin = adminHref
    ? `<p class="fine"><a class="text-link" href="${adminHref}">Check for problems</a></p>`
    : "";
  return shell("", `<article class="card accent-${escapeHtml(model.accent)}" data-state="ready">
    ${exampleBanner(model)}
    <header class="mast">
      <p class="kicker">This week</p>
      ${logo}
      <h1>${escapeHtml(model.orgName)}</h1>
      ${model.tagline ? `<p class="tagline">${escapeHtml(model.tagline)}</p>` : ""}
    </header>
    ${stale}
    ${actions(model)}
    ${linkList(model.links)}
    ${overflow}
    ${qrBlock(model)}
    <p class="fine">Edits in the sheet show up here within 10 minutes. No PageLink account. No tracking.</p>
    ${admin}
  </article>`);
}

export function renderAdmin(model) {
  const items = model.problems.length
    ? `<ul class="problems">${model.problems.map((problem) => {
        const where = problem.row ? `Row ${problem.row}${problem.title ? ` (${problem.title})` : ""}` : "Sheet";
        const line = problem.row
        ? `${where}: ${problem.message}. Skipped.`
        : `${where}: ${problem.message}`;
      return `<li>${escapeHtml(line)}</li>`;
      }).join("")}</ul>`
    : `<p class="empty">No problems. Every filled-in row is usable. Rows outside their dates are hidden on purpose and are not listed here.</p>`;
  const back = model.pagePath
    ? `<p><a class="action" href="${escapeHtml(model.pagePath)}">Back to the page</a></p>`
    : "";
  return shell("", `<article class="card accent-${escapeHtml(model.accent || "pine")}" data-state="admin">
    ${exampleBanner(model)}
    <p class="kicker">Problem check</p>
    <h1>${escapeHtml(model.orgName || "Links")}</h1>
    <p class="tagline">This check only reads the sheet. It doesn't change the sheet or the page.</p>
    <h2>Problems</h2>
    ${items}
    ${back}
  </article>`);
}

export function renderSetupResult(result) {
  if (!result?.ok) {
    return `<p class="error" role="alert">${escapeHtml(result?.message || "Something went wrong.")}</p>`;
  }
  const titles = (result.model?.links || []).map((link) => `<li>${escapeHtml(link.title)}</li>`).join("");
  const slug = result.slugNote ? `<p class="note">${escapeHtml(result.slugNote)}</p>` : "";
  const pretty = result.prettyUrl
    ? `<p class="fine">Short address already attached: <a class="text-link" href="${escapeHtml(result.prettyUrl)}">${escapeHtml(result.prettyUrl)}</a></p>`
    : "";
  const count = result.model?.links?.length || 0;
  return `<div class="result" role="status">
    <h2>Your page is ready</h2>
    <p>Put this link in your Page bio. It works now. You do not need another account.</p>
    ${slug}
    ${pretty}
    <input class="url" id="page-url" readonly value="${escapeHtml(result.url)}">
    <button type="button" class="action secondary" data-copy>Copy page link</button>
    <img class="qr-img" alt="QR code that opens this page" src="${result.qrDataUrl}" width="220" height="220">
    <a class="action" download="pagelink-qr.png" href="${result.qrDataUrl}">Download QR code</a>
    <p class="fine">${count === 1 ? "1 current link" : `${count} current links`} on the page right now.</p>
    ${titles ? `<ul class="preview">${titles}</ul>` : `<p class="empty">${EMPTY_MESSAGE}</p>`}
    <p><a class="text-link" href="${escapeHtml(result.url)}">Open the page</a></p>
  </div>`;
}

export function renderHome() {
  return shell("", `<article class="card accent-pine">
    <p class="kicker">Free 7-day test</p>
    <h1>One link that stays current.</h1>
    <p class="tagline">Facebook limits many Pages to two posts with a link each month. PageLink is a single link for your bio. It lists this week's livestream, events, or booking info, and you change those in a Google Sheet you own.</p>
    <p>It does not post to Facebook. It does not count visitors. There is no PageLink login. Anyone you make an editor of the sheet can update it.</p>
    <p><a class="action" href="memorial-baptist">Memorial Baptist Church</a></p>
    <p><a class="action secondary" href="example">See the EXAMPLE page</a></p>
  </article>

  <section class="card" id="setup">
    <h2>Set up your page</h2>
    <p>About 10 minutes. You need a Google account. You do not pay anyone, and you do not make a PageLink account.</p>
    <ol class="steps">
      <li>
        <strong>Make your own sheet.</strong>
        Download a template, then go to <a class="text-link" href="https://drive.google.com" rel="noopener noreferrer">Google Drive</a>.
        Choose New, then File upload. Open the file and choose Open with Google Sheets.
      </li>
      <li>
        <strong>Replace the EXAMPLE words</strong> on the Settings tab (column B only) and the Links tab.
        Dates look like 2026-10-20, or leave them blank. Pinned is Y or N.
        Accent is pine, navy, or ember. Leave the timezone as America/New_York unless you know another one, such as America/Chicago.
      </li>
      <li>
        <strong>Let PageLink read the sheet.</strong>
        Click Share. Under General access, choose Anyone with the link. Set the role to Viewer. Copy the link.
        People still cannot edit unless you invite them. Add a volunteer as Editor when they should change the livestream or the special.
        If PageLink cannot read the sheet, it says: PageLink can't read this Sheet. Set sharing to 'anyone with the link can view' and try again. No page is created until the sheet can be read.
        If sharing is blocked, use File → Share → Publish to web, publish the whole document, and paste that link instead. It contains /spreadsheets/d/e/.
      </li>
      <li>
        <strong>Paste that link below</strong> and press Create my page. Copy the page link and the QR code.
        Put the page link in your Facebook bio. You can also paste it into Settings, next to page_url, so the Planner can write it out.
      </li>
    </ol>
    <div class="actions">
      <a class="action" href="template/pagelink-church.xlsx">Download the church sheet</a>
      <a class="action" href="template/pagelink-service.xlsx">Download the service-business sheet</a>
    </div>

    <h3>Links columns</h3>
    <dl class="fields">
      <dt>title</dt><dd>Words people see. Required.</dd>
      <dt>url</dt><dd>Must start with https://, http://, tel:, or sms:. Required.</dd>
      <dt>start_date</dt><dd>First day to show the link, as YYYY-MM-DD. Blank means no start.</dd>
      <dt>end_date</dt><dd>Last day to show the link. It hides the day after this date. Blank means no end.</dd>
      <dt>pinned</dt><dd>Y keeps the link at the top. N or blank does not.</dd>
      <dt>category</dt><dd>Optional short label, such as livestream, event, or booking.</dd>
    </dl>

    <h3>Settings rows</h3>
    <p>Do not rename column A. Edit column B: org_name, tagline, phone, text_number, logo_url, accent, timezone, address, page_url. Phone is the Call button. Text number is the Text button. Address is Directions.</p>

    <form id="setup-form" action="#">
      <label for="sheet">Google Sheet link</label>
      <input id="sheet" name="sheet" type="text" required inputmode="url" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/d/…">
      <label for="slug">Short address, optional</label>
      <input id="slug" name="slug" type="text" maxlength="60" autocomplete="off" placeholder="grace-ocala">
      <p class="fine">Leave this blank and you still get a working page link. If the short address is already used, PageLink suggests another, such as grace-ocala-2. Typing a short address here does not turn it on.</p>
      <button type="submit" class="action">Create my page</button>
      <div id="setup-status"></div>
    </form>
  </section>

  <section class="card">
    <h2>After the page is up</h2>
    <p>Change the sheet whenever the livestream, the event, or the special changes. The public page reads the sheet itself. You do not come back here to publish. Allow up to 10 minutes.</p>
    <p>Add <span class="mono">/admin-check</span> to the end of the page link to see skipped rows. That check does not change anything. The page shows at most 30 current links.</p>
    <p>The Planner tab counts posts you mark Y this month and turns red on a third: "3 of 2 link posts planned". It never talks to Facebook. Rows marked N get three caption endings you can paste onto a post that has no direct link.</p>
  </section>`, { home: true });
}
