export const PUBLIC_SITE_URL = "https://sivanrab-eng.github.io/home-calendar";

export function getAppPath(path: string): string {
  const base = import.meta.env.BASE_URL || "/";
  const cleanBase = base === "/" ? "" : base.replace(/\/$/, "");
  return `${cleanBase}${path.startsWith("/") ? path : `/${path}`}`;
}

export function getAbsoluteAppUrl(path: string): string {
  return `${window.location.origin}${getAppPath(path)}`;
}

export function buildInvitationUrl(token: string): string {
  return `${PUBLIC_SITE_URL}/invite/${token}`;
}

export function getSafeRedirect(value: unknown): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return "/onboarding";
  }
  return value;
}

export function isInvitationToken(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
