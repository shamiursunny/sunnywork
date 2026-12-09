import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import type { PaddleSettingsInput } from "@/lib/make/paddle";

export const paddleCheckoutConfig = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { getPaddleCheckoutConfig } = await import("./paddle.server");
    return getPaddleCheckoutConfig((context as { userId: string }).userId);
  });

export const paddlePortal = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { createPaddlePortalForUser } = await import("./paddle.server");
    return createPaddlePortalForUser((context as { userId: string }).userId);
  });

export const adminPaymentSettings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { getAdminPaymentSettings } = await import("./paddle.server");
    return getAdminPaymentSettings((context as { userId: string }).userId);
  });

export const adminSavePayment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: PaddleSettingsInput) => input)
  .handler(async ({ context, data }) => {
    const { saveAdminPayment } = await import("./paddle.server");
    return saveAdminPayment((context as { userId: string }).userId, data);
  });

export const adminTestPayment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: PaddleSettingsInput) => input)
  .handler(async ({ context, data }) => {
    const { testAdminPayment } = await import("./paddle.server");
    return testAdminPayment((context as { userId: string }).userId, data);
  });
