/** True for loopback, link-local, private, and cloud-metadata addresses. */
export function isBlockedAddress(address: string): boolean {
  const h = address.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "::1" || h === "0.0.0.0" || h === "localhost") return true;
  if (h.startsWith("::ffff:")) return isBlockedAddress(h.slice("::ffff:".length));
  if (h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")) return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 10 || a === 127 || a === 0 || a === 169) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

/** True when the hostname itself is local, numeric, or a private address. */
export function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.+$/, "").replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h === "metadata.google.internal") {
    return true;
  }
  if (/^\d+$/.test(h) || /^0x[0-9a-f]+$/i.test(h)) return true;
  return isBlockedAddress(h);
}
