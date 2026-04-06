import crypto from "node:crypto";

const DEFAULT_SHARE_EXPIRY_DAYS = 7;

export type ShareScope = "full" | "expenses";

export type SharePayload = {
  tripId: string;
  exp: number;
  scope?: ShareScope;
};

const DEV_FALLBACK_SECRET =
  "__dev_only_share_link_secret__";

function getShareSecret() {
  const fromEnv = process.env.SHARE_LINK_SECRET?.trim();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "development") {
    return DEV_FALLBACK_SECRET;
  }
  throw new Error("Missing SHARE_LINK_SECRET");
}

function encodeBase64Url(input: string) {
  return Buffer.from(input, "utf8").toString("base64url");
}

function decodeBase64Url(input: string) {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signPayload(payloadBase64: string) {
  return crypto
    .createHmac("sha256", getShareSecret())
    .update(payloadBase64)
    .digest("base64url");
}

export function createShareToken(tripId: string, scope: ShareScope = "full") {
  const expiryDays = Number(process.env.SHARE_LINK_EXPIRES_DAYS ?? DEFAULT_SHARE_EXPIRY_DAYS);
  const exp = Math.floor(Date.now() / 1000) + Math.max(1, expiryDays) * 24 * 60 * 60;
  const payload: SharePayload =
    scope === "expenses"
      ? { tripId, exp, scope: "expenses" }
      : { tripId, exp };
  const payloadBase64 = encodeBase64Url(JSON.stringify(payload));
  const signature = signPayload(payloadBase64);
  return `${payloadBase64}.${signature}`;
}

export function verifyShareToken(token: string): SharePayload | null {
  const [payloadBase64, signature] = token.split(".");
  if (!payloadBase64 || !signature) return null;

  const expectedSig = signPayload(payloadBase64);
  if (signature !== expectedSig) return null;

  try {
    const payload = JSON.parse(decodeBase64Url(payloadBase64)) as SharePayload;
    if (!payload?.tripId || !payload?.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    const scope: ShareScope =
      payload.scope === "expenses" ? "expenses" : "full";
    return { ...payload, scope };
  } catch {
    return null;
  }
}
