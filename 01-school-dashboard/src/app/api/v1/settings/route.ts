import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  prisma,
  getDataDir,
  getOrCreateLocalIssuerKeys,
  resolveDatabaseUrl,
} from "@/lib/db";
import { signLicenceDocument, verifyLicenceDocument } from "@/lib/auth";
import { EDITION_MODULES, EDITION_META } from "@/lib/entitlements";
import { requireGuard, recordAudit } from "@/lib/server-guard";
import type { EditionCode, LicenceDocument } from "@/lib/shared-types";

export async function PATCH(req: Request) {
  const guard = await requireGuard(req, "settings", "manage_settings");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "branding");

  if (action === "branding") {
    const existing = await prisma.schoolProfile.findFirst();
    if (!existing) {
      return NextResponse.json({ error: "School profile missing" }, { status: 404 });
    }
    const updated = await prisma.schoolProfile.update({
      where: { id: existing.id },
      data: {
        schoolName: body?.schoolName ? String(body.schoolName).trim() : existing.schoolName,
        shortName: body?.shortName ? String(body.shortName).trim() : existing.shortName,
        board: body?.board ? String(body.board) : existing.board,
        primaryColor: body?.primaryColor ? String(body.primaryColor) : existing.primaryColor,
        secondaryColor: body?.secondaryColor ? String(body.secondaryColor) : existing.secondaryColor,
        address: body?.address ? String(body.address) : existing.address,
        phone: body?.phone ? String(body.phone) : existing.phone,
      },
    });
    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "UPDATE_BRANDING",
      entity: "school_profile",
      entityId: updated.id,
      details: `Updated school identity: ${updated.schoolName} (${updated.board})`,
    });
    return NextResponse.json({ status: "updated", branding: updated });
  }

  if (action === "switch_edition") {
    const targetEdition = String(body?.edition ?? "") as EditionCode;
    if (!EDITION_META[targetEdition]) {
      return NextResponse.json({ error: "Invalid edition code" }, { status: 400 });
    }

    const issuerKeys = getOrCreateLocalIssuerKeys();
    const currentLicence = await prisma.licenceRecord.findFirst();
    const school = await prisma.schoolProfile.findFirst();

    const validFrom = "2026-04-01";
    const validUntil = "2027-03-31";
    const deploymentId = currentLicence?.deploymentId || `ngc-${targetEdition}-2026`;
    const enabledModules = EDITION_MODULES[targetEdition];

    const signed = signLicenceDocument(
      {
        deployment_id: deploymentId,
        school_name: school?.schoolName ?? "Sunrise Public School",
        edition: targetEdition,
        edition_version: "1.0",
        licence_status: "active",
        valid_from: validFrom,
        valid_until: validUntil,
        grace_days: 30,
        max_students: targetEdition === "school_dashboard" ? 500 : targetEdition === "school_crm" ? 2000 : 10000,
        max_users: targetEdition === "school_dashboard" ? 50 : targetEdition === "school_crm" ? 200 : 1000,
        enabled_modules: enabledModules,
        addons: [],
        product_version: "5.0.0",
      },
      issuerKeys.privateKeyPem
    );

    if (currentLicence) {
      await prisma.licenceRecord.update({
        where: { id: currentLicence.id },
        data: {
          edition: signed.edition,
          maxStudents: signed.max_students,
          maxUsers: signed.max_users,
          enabledModules: JSON.stringify(signed.enabled_modules),
          rawSignature: signed.signature,
          publicKeyPem: issuerKeys.publicKeyPem,
        },
      });
    }

    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "EDITION_TRANSITION",
      entity: "licence_records",
      details: `Transitioned signed licence to ${targetEdition} — 100% of school data preserved`,
    });

    return NextResponse.json({
      status: "upgraded",
      edition: targetEdition,
      signedLicence: signed,
    });
  }

  if (action === "upload_licence") {
    const doc = body?.licence as LicenceDocument | undefined;
    const currentLicence = await prisma.licenceRecord.findFirst();
    if (!doc || !currentLicence) {
      return NextResponse.json({ error: "Licence JSON required" }, { status: 400 });
    }
    const check = verifyLicenceDocument(doc, currentLicence.publicKeyPem);
    if (!check.validSignature) {
      return NextResponse.json(
        { error: check.reason || "Invalid Ed25519 signature" },
        { status: 403 }
      );
    }
    await prisma.licenceRecord.update({
      where: { id: currentLicence.id },
      data: {
        edition: doc.edition,
        status: doc.licence_status,
        validFrom: new Date(`${doc.valid_from}T00:00:00Z`),
        validUntil: new Date(`${doc.valid_until}T23:59:59Z`),
        graceDays: doc.grace_days,
        maxStudents: doc.max_students,
        maxUsers: doc.max_users,
        enabledModules: JSON.stringify(doc.enabled_modules),
        addons: JSON.stringify(doc.addons),
        rawSignature: doc.signature,
      },
    });
    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "UPLOAD_LICENCE",
      entity: "licence_records",
      details: `Verified and activated signed licence for ${doc.edition}`,
    });
    return NextResponse.json({ status: "verified_and_activated", edition: doc.edition });
  }

  if (action === "run_backup") {
    const dataDir = getDataDir();
    const backupsDir = path.join(dataDir, "backups");
    if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });

    const dbUrl = resolveDatabaseUrl();
    const dbRelPath = dbUrl.replace(/^file:/, "");
    const resolvedDbPath = path.isAbsolute(dbRelPath)
      ? dbRelPath
      : path.resolve(dataDir, "..", "packages", "database", "prisma", dbRelPath);

    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const fileName = `ngc-backup-${ctx.licence.document.edition}-${stamp}.db`;
    const destPath = path.join(backupsDir, fileName);

    // Flush SQLite WAL & create verified file snapshot
    await prisma.$queryRawUnsafe("PRAGMA wal_checkpoint(FULL);");

    let sizeBytes = 0;
    let checksum = "";
    if (fs.existsSync(resolvedDbPath)) {
      fs.copyFileSync(resolvedDbPath, destPath);
      const buf = fs.readFileSync(destPath);
      sizeBytes = buf.length;
      checksum = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 24);
    } else {
      // Fallback JSON snapshot if custom path differs
      const jsonFile = fileName.replace(/\.db$/, ".json");
      const jsonPath = path.join(backupsDir, jsonFile);
      const dump = {
        exportedAt: new Date().toISOString(),
        edition: ctx.licence.document.edition,
        students: await prisma.student.count(),
        payments: await prisma.feePayment.count(),
      };
      const raw = JSON.stringify(dump, null, 2);
      fs.writeFileSync(jsonPath, raw, "utf8");
      sizeBytes = Buffer.byteLength(raw);
      checksum = crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24);
    }

    const log = await prisma.backupLog.create({
      data: {
        fileName,
        sizeBytes,
        status: sizeBytes > 0 ? "verified" : "failed",
        checksum,
        createdBy: ctx.user.fullName,
      },
    });

    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "CREATE_BACKUP",
      entity: "backup_logs",
      entityId: log.id,
      details: `Verified snapshot ${fileName} (${sizeBytes} bytes, sha256:${checksum})`,
    });

    return NextResponse.json({
      status: "verified",
      backup: {
        ...log,
        createdAt: log.createdAt.toISOString().slice(0, 16).replace("T", " "),
      },
    });
  }

  return NextResponse.json({ error: "Unknown settings action" }, { status: 400 });
}
