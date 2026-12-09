export function publicAlertUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("Alert URL is not valid");
  }
  if (url.protocol !== "https:") throw new Error("Alert URL must be HTTPS");
  const h = url.hostname.toLowerCase().replace(/\.+$/, "");
  if (h === "localhost" || h === "127.0.0.1" || h.endsWith(".local") || h.endsWith(".internal")) {
    throw new Error("That host is not allowed");
  }
  return url;
}
