import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const root = path.resolve(new URL("..", import.meta.url).pathname);

function waitForOutput(child, text, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${text}\n${buffer}`)), timeoutMs);
    const onData = (chunk) => {
      buffer += chunk.toString();
      if (buffer.includes(text)) {
        clearTimeout(timer);
        child.stdout.off("data", onData);
        resolve(buffer);
      }
    };
    child.stdout.on("data", onData);
  });
}

async function waitFor(url, timeoutMs = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
      /* chrome or the server is still starting */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`timeout waiting for ${url}`);
}

function cdp(ws) {
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
    }
  });
  return (method, params = {}) => new Promise((resolve, reject) => {
    const messageId = ++id;
    pending.set(messageId, { resolve, reject });
    ws.send(JSON.stringify({ id: messageId, method, params }));
  });
}

async function openPage(debugPort, url) {
  let created;
  for (const method of ["PUT", "GET"]) {
    const response = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent("about:blank")}`, { method });
    if (response.ok) {
      created = await response.json();
      break;
    }
  }
  if (!created?.webSocketDebuggerUrl) throw new Error("Chrome did not open a tab");
  const ws = new WebSocket(created.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const send = cdp(ws);
  await send("Network.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 360,
    height: 800,
    deviceScaleFactor: 1,
    mobile: true,
  });
  const hosts = new Set();
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.method !== "Network.requestWillBeSent") return;
    const requestUrl = message.params.request.url;
    if (requestUrl.startsWith("data:") || requestUrl.startsWith("blob:")) return;
    let parsed;
    try {
      parsed = new URL(requestUrl);
    } catch {
      return;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
    hosts.add(parsed.host);
  });
  await send("Page.navigate", { url });
  const started = Date.now();
  let details = null;
  while (Date.now() - started < 12000) {
    const result = await send("Runtime.evaluate", {
      expression: `(() => {
        const ready = document.querySelector("[data-state='ready'], [data-state='admin'], [data-state='updating'], #setup-form");
        if (!ready) return null;
        const doc = document.documentElement;
        const nodes = [...document.querySelectorAll("a.action, button, .links a, a.tap")];
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          cookie: document.cookie,
          title: document.title,
          text: document.body.innerText,
          buttons: nodes.map((el) => {
            const box = el.getBoundingClientRect();
            return { text: el.innerText.trim(), height: box.height, href: el.getAttribute("href") || "" };
          }),
          titles: [...document.querySelectorAll(".links .title, .tap .title")].map((el) => el.textContent),
          example: Boolean(document.querySelector(".example-flag")),
          qr: document.querySelector(".qr-img")?.getAttribute("src") || "",
        };
      })()`,
      returnByValue: true,
    });
    details = result.result.value;
    if (details) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return { send, ws, hosts, details };
}

test("phone layout, buttons, cookies, and the EXAMPLE page", { timeout: 60000 }, async () => {
  const port = 8731 + Math.floor(Math.random() * 1000);
  const debugPort = 9400 + Math.floor(Math.random() * 400);
  const profile = mkdtempSync(path.join(tmpdir(), "pagelink-chrome-"));
  const server = spawn(process.execPath, ["server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const chrome = spawn("google-chrome", [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profile}`,
    "about:blank",
  ], { stdio: "ignore" });

  try {
    await waitForOutput(server, "PageLink preview");
    await waitFor(`http://127.0.0.1:${debugPort}/json/version`);
    const page = await openPage(debugPort, `http://127.0.0.1:${port}/example`);
    assert.ok(page.details, "example page rendered");
    assert.ok(page.details.scrollWidth <= page.details.clientWidth + 1, `horizontal scroll ${page.details.scrollWidth} > ${page.details.clientWidth}`);
    assert.equal(page.details.cookie, "");
    assert.equal(page.details.example, true, JSON.stringify({ title: page.details.title, titles: page.details.titles, text: page.details.text.slice(0, 600) }));
    assert.deepEqual(page.details.titles, ["Sunday livestream", "Service times", "Plan a visit"]);
    assert.ok(page.details.buttons.some((button) => button.href.startsWith("tel:3525550148") && button.height >= 44));
    assert.ok(page.details.buttons.some((button) => button.href.startsWith("sms:3525550199") && button.height >= 44));
    assert.ok(page.details.buttons.some((button) => button.text === "Directions" && button.height >= 44));
    assert.ok(page.details.buttons.some((button) => button.text === "Download QR code" && button.height >= 44));
    assert.ok(page.details.buttons.every((button) => button.height >= 44));
    assert.ok(page.details.qr.startsWith("data:image/png"));
    assert.equal([...page.hosts].every((host) => host.startsWith("127.0.0.1")), true, [...page.hosts].join(","));
    assert.doesNotMatch(page.details.text, /Sneaky button/);
    page.ws.close();

    const admin = await openPage(debugPort, `http://127.0.0.1:${port}/example/admin-check`);
    assert.match(admin.details.text, /Problems/);
    assert.match(admin.details.text, /Sneaky button/);
    assert.match(admin.details.text, /doesn't change the sheet or the page/);
    assert.equal(admin.details.cookie, "");
    assert.ok(admin.details.scrollWidth <= admin.details.clientWidth + 1);
    admin.ws.close();

    const home = await openPage(debugPort, `http://127.0.0.1:${port}/`);
    assert.match(home.details.text, /Anyone with the link/);
    assert.match(home.details.text, /Create my page/);
    assert.equal(home.details.cookie, "");
    assert.ok(home.details.scrollWidth <= home.details.clientWidth + 1);
    assert.ok(home.details.buttons.every((button) => button.height >= 44));
    home.ws.close();

    const church = await openPage(debugPort, `http://127.0.0.1:${port}/memorial-baptist`);
    assert.match(church.details.text, /Memorial Baptist Church/);
    assert.match(church.details.text, /You're among friends\./);
    assert.match(church.details.text, /Schedule a Visit/);
    assert.match(church.details.text, /3693 SE 95th St/);
    assert.match(church.details.text, /\(352\) 245-8326/);
    assert.match(church.details.text, /Made with PageLink/);
    assert.doesNotMatch(church.details.text, /Links are loading \/ unavailable/);
    assert.equal(church.details.cookie, "");
    assert.ok(church.details.scrollWidth <= church.details.clientWidth + 1);
    const allowed = new Set(["127.0.0.1", "docs.google.com", "accounts.google.com", "irp-cdn.multiscreensite.com"]);
    for (const host of church.hosts) {
      const name = host.split(":")[0];
      assert.equal(allowed.has(name), true, host);
    }
    church.ws.close();

    const aw = await openPage(debugPort, `http://127.0.0.1:${port}/aw-softwash`);
    assert.ok(aw.details, "aw-softwash page rendered");
    assert.match(aw.details.text, /A&W Softwash, LLC/);
    assert.match(aw.details.text, /Soft washing for roofs, houses, driveways and pavers\./);
    assert.match(aw.details.text, /Serving Ocala, Belleview & Marion County, FL\./);
    assert.deepEqual(aw.details.titles, [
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
    assert.ok(aw.details.buttons.some((button) => button.href === "tel:+13522390534" && button.height >= 44));
    assert.ok(aw.details.buttons.some((button) => button.href === "sms:+13527555519" && button.height >= 44));
    assert.ok(aw.details.buttons.some((button) => button.href === "data/aw-softwash/Adam-Wright-AW-Softwash.vcf" && button.height >= 44));
    assert.ok(aw.details.buttons.some((button) => button.href === "https://zolato.ai/f/k3O9w2vwu11uFL2uZp4bq5NG" && button.height >= 44));
    assert.ok(aw.details.buttons.every((button) => button.height >= 44));
    assert.doesNotMatch(aw.details.text, /3121/);
    assert.doesNotMatch(aw.details.text, /103rd/);
    assert.doesNotMatch(aw.details.text, /Links are loading \/ unavailable/);
    assert.equal(aw.details.cookie, "");
    assert.ok(aw.details.scrollWidth <= aw.details.clientWidth + 1);
    assert.equal([...aw.hosts].every((host) => host.split(":")[0] === "127.0.0.1"), true, [...aw.hosts].join(","));
    aw.ws.close();
  } finally {
    server.kill("SIGTERM");
    chrome.kill("SIGKILL");
  }
});
