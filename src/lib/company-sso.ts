import "server-only";

/** Better Auth provider id. The IDP must allow the redirect URL /api/auth/callback/company. */
export const COMPANY_PROVIDER_ID = "company";

function readConfig() {
  const {
    SSO_DISCOVERY_URL: discoveryUrl,
    SSO_CLIENT_ID: clientId,
    SSO_CLIENT_SECRET: clientSecret,
    SSO_EMAIL_DOMAINS: domainList,
  } = process.env;
  if (!discoveryUrl && !clientId && !clientSecret && !domainList) return null;
  // Half-finished settings must not quietly fall back to passwords.
  if (!discoveryUrl || !clientId || !clientSecret || !domainList) {
    throw new Error("Company sign-in needs all four SSO_ settings. See .env.example.");
  }
  const domains = domainList
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  return { discoveryUrl, clientId, clientSecret, domains };
}

/** Inovaare's identity provider (any OpenID Connect IDP), or null if not connected yet. */
export const companySso = readConfig();

/** True if people with this email must sign in through the company IDP. */
export function usesCompanySso(email: string) {
  const domain = email.trim().toLowerCase().split("@").at(-1) ?? "";
  return companySso?.domains.includes(domain) ?? false;
}
