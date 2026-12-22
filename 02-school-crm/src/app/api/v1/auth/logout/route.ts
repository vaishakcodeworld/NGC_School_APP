import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import { getAuthenticatedContext, recordAudit } from "@/lib/server-guard";

export async function POST(req: Request) {
  const ctx = await getAuthenticatedContext(req);
  if (ctx) {
    await prisma.userSession.updateMany({
      where: { tokenId: ctx.sessionId },
      data: { revoked: true },
    });
    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "LOGOUT",
      entity: "user_sessions",
      entityId: ctx.sessionId,
      details: "User signed out",
    });
  }

  const res = NextResponse.json({ status: "signed_out" });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
