import crypto from "node:crypto";
import type { LicenceDocument, UserRole } from "./shared-types";

// =============================================================================
// Password Hashing (Scrypt + Timing-Safe Comparison)
// =============================================================================
const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, expectedHex] = parts;
  const expectedBuf = Buffer.from(expectedHex, "hex");
  const actualBuf = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

// =============================================================================
// HMAC-SHA256 Signed Session Tokens
// =============================================================================
export const SESSION_COOKIE_NAME = "ngc_session";

export interface SessionPayload {
  sid: string;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): Buffer {
  const pad = 4 - (input.length % 4);
  const padded = input + (pad < 4 ? "=".repeat(pad) : "");
  return Buffer.from(padded.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

export function signSessionToken(payload: SessionPayload, secret: string): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "NGC-SES" }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const data = `${header}.${body}`;
  const sig = base64UrlEncode(crypto.createHmac("sha256", secret).update(data).digest());
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string, secret: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const data = `${header}.${body}`;
    const expectedSig = base64UrlEncode(crypto.createHmac("sha256", secret).update(data).digest());
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(base64UrlDecode(body).toString("utf8")) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateOpaqueId(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("hex");
}

// =============================================================================
// Offline Ed25519 Licence Signer & Verifier
// =============================================================================
export function canonicalLicencePayload(doc: Omit<LicenceDocument, "signature">): string {
  const ordered = {
    deployment_id: doc.deployment_id,
    school_name: doc.school_name,
    edition: doc.edition,
    edition_version: doc.edition_version,
    licence_status: doc.licence_status,
    valid_from: doc.valid_from,
    valid_until: doc.valid_until,
    grace_days: doc.grace_days,
    max_students: doc.max_students,
    max_users: doc.max_users,
    enabled_modules: [...doc.enabled_modules].sort(),
    addons: [...doc.addons].sort(),
    product_version: doc.product_version,
  };
  return JSON.stringify(ordered);
}

export function generateEd25519KeyPair(): { publicKeyPem: string; privateKeyPem: string } {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  return {
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privateKeyPem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

export function signLicenceDocument(
  payload: Omit<LicenceDocument, "signature">,
  privateKeyPem: string
): LicenceDocument {
  const canonical = canonicalLicencePayload(payload);
  const sig = crypto.sign(null, Buffer.from(canonical, "utf8"), privateKeyPem);
  return {
    ...payload,
    signature: sig.toString("base64"),
  };
}

export interface LicenceVerificationResult {
  validSignature: boolean;
  status: "active" | "grace" | "expired" | "suspended" | "invalid";
  daysRemaining: number;
  reason?: string;
}

export function verifyLicenceDocument(
  doc: LicenceDocument,
  publicKeyPem: string,
  now: Date = new Date()
): LicenceVerificationResult {
  try {
    const { signature, ...rest } = doc;
    if (!signature) {
      return { validSignature: false, status: "invalid", daysRemaining: 0, reason: "Missing signature" };
    }
    const canonical = canonicalLicencePayload(rest);
    const ok = crypto.verify(
      null,
      Buffer.from(canonical, "utf8"),
      publicKeyPem,
      Buffer.from(signature, "base64")
    );
    if (!ok) {
      return { validSignature: false, status: "invalid", daysRemaining: 0, reason: "Ed25519 signature mismatch" };
    }
    if (doc.licence_status === "suspended") {
      return { validSignature: true, status: "suspended", daysRemaining: 0, reason: "Licence suspended" };
    }
    const validUntil = new Date(`${doc.valid_until}T23:59:59Z`);
    const diffMs = validUntil.getTime() - now.getTime();
    const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (daysRemaining >= 0) {
      return { validSignature: true, status: "active", daysRemaining };
    }
    if (Math.abs(daysRemaining) <= doc.grace_days) {
      return {
        validSignature: true,
        status: "grace",
        daysRemaining,
        reason: `In ${doc.grace_days}-day renewal grace period`,
      };
    }
    return { validSignature: true, status: "expired", daysRemaining, reason: "Licence expired beyond grace period" };
  } catch (err) {
    return {
      validSignature: false,
      status: "invalid",
      daysRemaining: 0,
      reason: err instanceof Error ? err.message : "Verification error",
    };
  }
}
