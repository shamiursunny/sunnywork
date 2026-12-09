import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type BrowserActInput = {
  url: string;
  action: "read" | "fill" | "click" | "search" | "scrape";
  fields?: string;
  button?: string;
  target?: string;
  query?: string;
  selector?: string;
};

export type BrowserActResult = {
  ok: boolean;
  error?: string;
  action?: string;
  url?: string;
  title?: string;
  text?: string;
  fields?: { name: string; type: string; placeholder: string }[];
  buttons?: string[];
  links?: { text: string; href: string }[];
  filled?: string[];
  values?: Record<string, string>;
  clicked?: string;
  note?: string;
  query?: string;
  selector?: string;
  results?: { title: string; url: string; snippet: string }[];
  matches?: string[];
};

function browserScript() {
  const candidates = [
    join(process.cwd(), "scripts/browser-act.mjs"),
    join(dirname(fileURLToPath(import.meta.url)), "../../../scripts/browser-act.mjs"),
  ];
  return candidates.find((path) => existsSync(path)) ?? "";
}

export function runBrowserAct(input: BrowserActInput): Promise<BrowserActResult> {
  let fields: Record<string, string> = {};
  if (input.fields?.trim()) {
    try {
      const parsed = JSON.parse(input.fields) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        fields = Object.fromEntries(Object.entries(parsed as Record<string, unknown>).map(([key, value]) => [key, String(value)]));
      }
    } catch {
      return Promise.resolve({ ok: false, error: "Fields must be a JSON object of input name to value" });
    }
  }
  return new Promise((resolve) => {
    const script = browserScript();
    if (!script) {
      resolve({ ok: false, error: "The page runner is not installed on this server" });
      return;
    }
    const child = spawn(process.execPath, [script], { cwd: process.cwd() });
    let out = "";
    let err = "";
    let settled = false;
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish({ ok: false, error: "The page took too long" });
    }, 40_000);
    function finish(result: BrowserActResult) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    }
    child.stdout.on("data", (chunk: Buffer) => {
      out += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      err += chunk.toString();
    });
    child.on("error", (error) => finish({ ok: false, error: error.message }));
    child.on("close", () => {
      try {
        finish(JSON.parse(out) as BrowserActResult);
      } catch {
        finish({ ok: false, error: err.trim().slice(0, 300) || "The browser returned nothing" });
      }
    });
    child.stdin.end(JSON.stringify({ ...input, fields }));
  });
}
