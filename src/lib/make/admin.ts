export const ADMIN_EMAIL = "shamiur.sunny@gmail.com";

export function normalizeEmail(email: string | null | undefined): string {
  return (email || "").trim().toLowerCase();
}

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return normalizeEmail(email) === ADMIN_EMAIL;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return isSuperAdminEmail(email);
}

export function normalizeGrantEmail(email: string | null | undefined): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized || normalized.length > 254) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : null;
}

export const PLAN_PRICE_CENTS = { core: 0, pro: 2900 } as const;
