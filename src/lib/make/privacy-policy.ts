export const PRIVACY_REQUEST_TYPES = [
  "access",
  "export",
  "rectification",
  "erasure",
  "restriction",
  "objection",
  "other",
] as const;

export type PrivacyRequestType = (typeof PRIVACY_REQUEST_TYPES)[number];
export type PrivacyRequestStatus =
  | "pending"
  | "in_review"
  | "fulfilled"
  | "declined"
  | "cancelled";

export const PRIVACY_REVIEW_STATUSES = ["in_review", "fulfilled", "declined"] as const;
export type PrivacyReviewStatus = (typeof PRIVACY_REVIEW_STATUSES)[number];

export function validatePrivacyRequestInput(
  input: unknown,
): { requestType: PrivacyRequestType; message: string } {
  if (
    !input ||
    typeof input !== "object" ||
    !("requestType" in input) ||
    typeof input.requestType !== "string" ||
    !PRIVACY_REQUEST_TYPES.includes(input.requestType as PrivacyRequestType)
  ) {
    throw new Error("Choose a valid privacy request type.");
  }

  const rawMessage =
    "message" in input && typeof input.message === "string" ? input.message : "";
  const message = rawMessage.trim();
  if (message.length > 2000) {
    throw new Error("Additional details must be 2,000 characters or fewer.");
  }

  return { requestType: input.requestType as PrivacyRequestType, message };
}

export function validatePrivacyReviewInput(
  input: unknown,
): { requestId: string; status: PrivacyReviewStatus } {
  if (
    !input ||
    typeof input !== "object" ||
    !("requestId" in input) ||
    typeof input.requestId !== "string" ||
    !/^pr_[0-9a-f-]{36}$/i.test(input.requestId)
  ) {
    throw new Error("Choose a valid privacy request.");
  }

  if (
    !("status" in input) ||
    typeof input.status !== "string" ||
    !PRIVACY_REVIEW_STATUSES.includes(input.status as PrivacyReviewStatus)
  ) {
    throw new Error("Choose a valid review status.");
  }

  return { requestId: input.requestId, status: input.status as PrivacyReviewStatus };
}

export function canReviewPrivacyRequestStatus(
  currentStatus: PrivacyRequestStatus,
  nextStatus: PrivacyReviewStatus,
): boolean {
  return (
    (currentStatus === "pending" || currentStatus === "in_review") &&
    PRIVACY_REVIEW_STATUSES.includes(nextStatus)
  );
}
