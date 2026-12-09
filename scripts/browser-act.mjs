import { lookup } from "node:dns/promises";
import { chromium } from "playwright";

function blockedHost(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/\.+$/, "").replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h === "0.0.0.0" || h === "::1" || h.endsWith(".local") || h.endsWith(".internal") || h === "metadata.google.internal") {
    return true;
  }
  if (h.startsWith("::ffff:")) return blockedHost(h.slice("::ffff:".length));
  if (h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")) return true;
  if (/^\d+$/.test(h) || /^0x[0-9a-f]+$/i.test(h)) return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const parts = m.slice(1).map(Number);
  if (parts.some((part) => part > 255)) return true;
  const [a, b] = parts;
  return a === 10 || a === 127 || a === 0 || a === 169 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

const dnsCache = new Map();

async function resolvesPrivate(hostname) {
  if (blockedHost(hostname)) return true;
  const key = hostname.toLowerCase();
  if (dnsCache.has(key)) return dnsCache.get(key);
  let blocked = true;
  try {
    const found = await lookup(hostname, { all: true, verbatim: true });
    blocked = found.length === 0 || found.some((item) => blockedHost(item.address));
  } catch {
    blocked = true;
  }
  dnsCache.set(key, blocked);
  return blocked;
}

function allowed(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (blockedHost(url.hostname)) return null;
  return url;
}

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const input = JSON.parse(Buffer.concat(chunks).toString() || "{}");
const action = ["fill", "click", "search", "scrape"].includes(input.action) ? input.action : "read";
let rawUrl = String(input.url || "");
if (action === "search") {
  const query = String(input.query || "").trim().slice(0, 180);
  if (!query && !rawUrl) {
    process.stdout.write(JSON.stringify({ ok: false, error: "Type what to search for" }));
    process.exit(0);
  }
  if (query) rawUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
}
const pageUrl = allowed(rawUrl);
if (!pageUrl || (await resolvesPrivate(pageUrl.hostname))) {
  process.stdout.write(JSON.stringify({ ok: false, error: "Only a public http or https URL is allowed" }));
  process.exit(0);
}

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
try {
  const page = await browser.newPage();
  await page.route("**/*", async (route) => {
    let host = "";
    try {
      host = new URL(route.request().url()).hostname;
    } catch {
      await route.abort();
      return;
    }
    const type = route.request().resourceType();
    const needsDns = type === "document" || type === "xhr" || type === "fetch";
    if (blockedHost(host) || (needsDns && (await resolvesPrivate(host)))) {
      await route.abort();
      return;
    }
    await route.continue();
  });
  page.setDefaultTimeout(12_000);
  await page.goto(pageUrl.href, { waitUntil: "domcontentloaded", timeout: 20_000 });
  await page.waitForTimeout(800);
  const here = allowed(page.url());
  if (!here) throw new Error("The page moved to a blocked address");

  if (action === "fill") {
    const fields = input.fields && typeof input.fields === "object" ? input.fields : {};
    const filled = [];
    for (const [name, value] of Object.entries(fields)) {
      if (!/^[A-Za-z][A-Za-z0-9_.:-]{0,40}$/.test(name)) continue;
      const box = page.locator(`[name="${name}"]`).first();
      await box.waitFor({ state: "visible", timeout: 8_000 });
      await box.fill(String(value).slice(0, 4000));
      filled.push(name);
    }
    const values = await page.evaluate(() =>
      Object.fromEntries(
        [...document.querySelectorAll("input, textarea")].flatMap((el) => {
          const name = el.getAttribute("name") || "";
          const type = (el.getAttribute("type") || "").toLowerCase();
          if (!name || type === "password" || type === "hidden") return [];
          return [[name, el.value]];
        }),
      ),
    );
    if (input.button) {
      await page.getByRole("button", { name: String(input.button).slice(0, 80) }).first().click();
      await page.waitForTimeout(1000);
    }
    const landed = allowed(page.url());
    if (!landed) throw new Error("The page moved to a blocked address");
    process.stdout.write(JSON.stringify({ ok: true, action, url: landed.href, filled, values, clicked: input.button ? String(input.button).slice(0, 80) : "" }));
  } else if (action === "click") {
    const target = String(input.target || "").slice(0, 80);
    if (!target) throw new Error("Say which button or link to click");
    await page.getByText(target, { exact: false }).first().click();
    await page.waitForTimeout(1000);
    const landed = allowed(page.url());
    if (!landed) {
      process.stdout.write(JSON.stringify({ ok: true, action, url: here.href, clicked: target, note: "Clicked. The next page is not a public URL, so the browser stayed on the page it opened." }));
    } else {
      process.stdout.write(JSON.stringify({ ok: true, action, url: landed.href, clicked: target }));
    }
  } else if (action === "search") {
    const results = await page.evaluate(() => {
      const rows = [...document.querySelectorAll(".result, .web-result")].slice(0, 8);
      const picked = rows
        .map((row) => {
          const link = row.querySelector("a.result__a, a[href]");
          const snippet = row.querySelector(".result__snippet, .result__extras");
          return {
            title: (link?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 180),
            url: link?.href || "",
            snippet: (snippet?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 300),
          };
        })
        .filter((row) => row.title && row.url.startsWith("http"));
      if (picked.length) return picked;
      return [...document.querySelectorAll("a[href]")]
        .map((link) => ({
          title: (link.textContent || "").replace(/\s+/g, " ").trim().slice(0, 180),
          url: link.href,
          snippet: "",
        }))
        .filter((row) => row.title && row.url.startsWith("http") && !row.url.includes("duckduckgo.com"))
        .slice(0, 8);
    });
    process.stdout.write(JSON.stringify({ ok: true, action, url: here.href, query: String(input.query || "").slice(0, 180), results }));
  } else if (action === "scrape") {
    const selector = String(input.selector || "").trim().slice(0, 120);
    if (selector && !/^[A-Za-z0-9_.:#\[\]="'\s>,+~|()*-]+$/.test(selector)) {
      throw new Error("That selector is not allowed");
    }
    const matches = selector
      ? (await page.locator(selector).allTextContents()).map((text) => text.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 20)
      : [];
    const snap = await page.evaluate(() => ({
      title: document.title,
      text: (document.body?.innerText || "").replace(/\s+\n/g, "\n").trim().slice(0, 4000),
    }));
    process.stdout.write(JSON.stringify({ ok: true, action, url: here.href, selector, matches, ...snap }));
  } else {
    const snap = await page.evaluate(() => {
      const text = (document.body?.innerText || "").replace(/\s+\n/g, "\n").trim().slice(0, 2500);
      const fields = [...document.querySelectorAll("input, textarea, select")]
        .map((el) => ({
          name: el.getAttribute("name") || "",
          type: (el.getAttribute("type") || el.tagName).toLowerCase(),
          placeholder: el.getAttribute("placeholder") || "",
        }))
        .filter((el) => el.name && el.type !== "hidden" && el.type !== "submit");
      const buttons = [...document.querySelectorAll("button, input[type='submit'], [role='button']")]
        .map((el) => (el.innerText || el.getAttribute("value") || "").trim())
        .filter(Boolean)
        .slice(0, 12);
      const links = [...document.querySelectorAll("a[href]")]
        .map((el) => ({ text: (el.innerText || "").trim().slice(0, 80), href: el.href }))
        .filter((el) => el.text && el.href.startsWith("http"))
        .slice(0, 12);
      return { title: document.title, text, fields, buttons, links };
    });
    process.stdout.write(JSON.stringify({ ok: true, action, url: here.href, ...snap }));
  }
} catch (err) {
  process.stdout.write(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "The page action failed" }));
} finally {
  await browser.close();
}
