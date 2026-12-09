export const ADMIN_EMAIL = "shamiur.sunny@gmail.com";

export function isAdminEmail(email: string | null | undefined): boolean {
  return (email || "").trim().toLowerCase() === ADMIN_EMAIL;
}

export const PLAN_PRICE_CENTS = { core: 0, pro: 2900 } as const;
