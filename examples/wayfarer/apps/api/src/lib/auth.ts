import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const TokenPayloadSchema = z.object({
  userId: z.string(),
  exp: z.number(),
});

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  const salt = parts[0];
  const expectedHex = parts[1];
  if (salt === undefined || expectedHex === undefined) {
    return false;
  }

  const expectedBuffer = Buffer.from(expectedHex, "hex");
  const actualBuffer = scryptSync(password, salt, 64);
  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, actualBuffer);
}

export function signAuthToken(userId: string, secret: string, nowMs: number): string {
  const payload = {
    userId,
    exp: nowMs + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifyAuthToken(
  token: string,
  secret: string,
  nowMs: number,
): { userId: string } | null {
  const parts = token.split(".");
  const encodedPayload = parts[0];
  const signature = parts[1];
  if (encodedPayload === undefined || signature === undefined || parts.length !== 2) {
    return null;
  }

  const expectedSignature = createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");

  const sigBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");
  if (sigBuffer.length !== expectedBuffer.length || !timingSafeEqual(sigBuffer, expectedBuffer)) {
    return null;
  }

  try {
    const rawJson = Buffer.from(encodedPayload, "base64url").toString("utf8");
    const parsed = TokenPayloadSchema.safeParse(JSON.parse(rawJson));
    if (!parsed.success || parsed.data.exp <= nowMs) {
      return null;
    }
    return { userId: parsed.data.userId };
  } catch {
    return null;
  }
}

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (authorizationHeader === undefined) {
    return null;
  }
  const prefix = "Bearer ";
  if (!authorizationHeader.startsWith(prefix)) {
    return null;
  }
  const token = authorizationHeader.slice(prefix.length).trim();
  return token.length > 0 ? token : null;
}
