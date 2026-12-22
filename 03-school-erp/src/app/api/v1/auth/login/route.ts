import { NextResponse } from "next/server";
import { prisma, ensureDatabaseSeeded, getRuntimeSecrets } from "@/lib/db";
import {
  verifyPassword,
  signSessionToken,
  generateOpaqueId,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import type { UserRole } from "@/lib/shared-types";
import { recordAudit } from "@/lib/server-guard";

export async function POST(req: Request) {
  await ensureDatabaseSeeded();
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required" },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) {
    return NextResponse.json(
      { error: "Invalid credentials" },
      { status: 401 }
    );
  }

  const valid = verifyPassword(password, user.passwordHash);
  if (!valid) {
    await prisma.user.update({
      where: { id: user.id },
      data: { failedAttempts: { increment: 1 } },
    });
    await recordAudit({
      actorId: user.id,
      actorName: user.fullName,
      role: user.role,
      action: "LOGIN_FAILED",
      entity: "users",
      entityId: user.id,
      details: `Failed login attempt for ${email}`,
    });
    return NextResponse.json(
      { error: "Invalid credentials" },
      { status: 401 }
    );
  }

  const sid = generateOpaqueId(24);
  const now = Date.now();
  const ttlMs = 1000 * 60 * 60 * 12; // 12 hours
  const expiresAt = new Date(now + ttlMs);

  await prisma.userSession.create({
    data: {
      userId: user.id,
      tokenId: sid,
      expiresAt,
      userAgent: req.headers.get("user-agent") ?? "web",
    },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { failedAttempts: 0, lastLoginAt: new Date() },
  });

  await recordAudit({
    actorId: user.id,
    actorName: user.fullName,
    role: user.role,
    action: "LOGIN_SUCCESS",
    entity: "user_sessions",
    entityId: sid,
    details: `Authenticated session started (${user.role})`,
  });

  const { sessionSecret } = getRuntimeSecrets();
  const token = signSessionToken(
    {
      sid,
      uid: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      iat: now,
      exp: now + ttlMs,
    },
    sessionSecret
  );

  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      twoFactorOn: user.twoFactorOn,
    },
  });

  const isHttps =
    req.url.startsWith("https://") ||
    req.headers.get("x-forwarded-proto") === "https";

  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(ttlMs / 1000),
    secure: isHttps,
  });

  return res;
}
