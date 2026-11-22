const RESERVED = new Set([
  "p",
  "setup",
  "css",
  "js",
  "data",
  "template",
  "vendor",
  "assets",
  "admin-check",
  "index.html",
]);

export function slugify(input) {
  return String(input ?? "")
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function suggestSlug(wanted, taken) {
  const used = new Set(taken);
  if (!used.has(wanted)) return wanted;
  let n = 2;
  while (used.has(`${wanted}-${n}`)) n += 1;
  return `${wanted}-${n}`;
}

export function reservedSlugs() {
  return RESERVED;
}

export function sheetIdFromQuery(search) {
  const raw = String(search ?? "");
  if (raw.startsWith("?/")) return "";
  const params = new URLSearchParams(raw.startsWith("?") ? raw.slice(1) : raw);
  const id = params.get("sheet") || "";
  if (!/^[a-zA-Z0-9-_]{10,}$/.test(id)) return "";
  return id;
}

export function joinUrl(origin, basePath, routePath) {
  const base = basePath.endsWith("/") ? basePath : `${basePath}/`;
  const route = String(routePath).replace(/^\//, "");
  return `${origin.replace(/\/$/, "")}${base}${route}`;
}

export function basePathFromHref(baseHref, origin) {
  const url = new URL(baseHref, origin);
  return url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
}

export function parseRoute(pathname, basePath) {
  let path = pathname || "/";
  if (basePath !== "/" && path.startsWith(basePath)) {
    path = `/${path.slice(basePath.length)}`;
  } else if (basePath !== "/" && `${path}/` === basePath) {
    path = "/";
  }
  path = path.replace(/\/index\.html$/, "/");
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  const parts = path.split("/").filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });

  if (parts.length === 0 || (parts.length === 1 && parts[0] === "setup")) {
    return { name: "home" };
  }
  if (parts[0] === "p" && parts[1] && parts.length <= 3) {
    if (parts.length === 3 && parts[2] !== "admin-check") return { name: "notfound" };
    return {
      name: "page",
      sheetId: parts[1],
      admin: parts[2] === "admin-check",
    };
  }
  if (parts.length === 1) return { name: "page", slug: parts[0], admin: false };
  if (parts.length === 2 && parts[1] === "admin-check") {
    return { name: "page", slug: parts[0], admin: true };
  }
  return { name: "notfound" };
}
