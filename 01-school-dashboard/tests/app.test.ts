import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  generateEd25519KeyPair,
  signLicenceDocument,
  verifyLicenceDocument,
} from "../src/lib/auth.ts";
import {
  EDITION_MODULES,
  isModuleEnabled,
  validateModuleDependencies,
  hasPermission,
} from "../src/lib/entitlements.ts";

test("Standalone auth & Ed25519 licence security checks pass", () => {
  const hash = hashPassword("Principal@2026");
  assert.equal(verifyPassword("Principal@2026", hash), true);
  assert.equal(verifyPassword("BadPass", hash), false);

  const tok = signSessionToken(
    {
      sid: "s1",
      uid: "u1",
      email: "principal@sunrise.edu.in",
      fullName: "Dr. Ananya Rao",
      role: "principal",
      iat: Date.now(),
      exp: Date.now() + 60_000,
    },
    "standalone-test-secret"
  );
  assert.equal(verifySessionToken(tok, "standalone-test-secret")?.role, "principal");
  assert.equal(verifySessionToken(tok + "x", "standalone-test-secret"), null);

  const keys = generateEd25519KeyPair();
  const doc = signLicenceDocument(
    {
      deployment_id: "ngc-school_dashboard-test",
      school_name: "Sunrise Public School",
      edition: "school_dashboard",
      edition_version: "1.0",
      licence_status: "active",
      valid_from: "2026-04-01",
      valid_until: "2027-03-31",
      grace_days: 30,
      max_students: 1000,
      max_users: 100,
      enabled_modules: EDITION_MODULES["school_dashboard"],
      addons: [],
      product_version: "5.0.0",
    },
    keys.privateKeyPem
  );
  assert.equal(verifyLicenceDocument(doc, keys.publicKeyPem, new Date("2026-12-21T00:00:00Z")).validSignature, true);
  assert.equal(verifyLicenceDocument({ ...doc, max_students: 999999 }, keys.publicKeyPem).validSignature, false);
  assert.equal(validateModuleDependencies(EDITION_MODULES["school_dashboard"]).valid, true);
  assert.equal(isModuleEnabled("school_dashboard", "students"), true);
  assert.equal(hasPermission("parent", "fees_basic", "create"), false);
});

test("Standalone database seeds and persists records cleanly", async () => {
  const appDir = path.resolve(import.meta.dirname, "..");
  const testDb = path.join(appDir, "data", "test_app.db");
  if (fs.existsSync(testDb)) fs.unlinkSync(testDb);
  const dbUrl = `file:${testDb}`;
  process.env.DATABASE_URL = dbUrl;
  process.env.NGC_EDITION = "school_dashboard";

  execFileSync(
    process.execPath,
    [path.join(appDir, "scripts", "prisma-local.mjs"), "db", "push", "--skip-generate"],
    { cwd: appDir, env: { ...process.env, DATABASE_URL: dbUrl }, stdio: "pipe" }
  );

  const { prisma, ensureDatabaseSeeded } = await import("../src/lib/db.ts");
  await ensureDatabaseSeeded();
  const count = await prisma.student.count();
  const lic = await prisma.licenceRecord.findFirst();
  assert.ok(count >= 9);
  assert.equal(lic?.edition, "school_dashboard");

  // Multi-child / sibling parent verification
  const parentUser = await prisma.user.findUnique({ where: { email: "parent@sunrise.edu.in" } });
  assert.ok(parentUser?.linkedEntityId);
  const linkedChildren = await prisma.parentStudentLink.findMany({
    where: { guardianId: parentUser.linkedEntityId },
    include: { student: true },
  });
  assert.equal(linkedChildren.length, 2);
  const childNames = linkedChildren.map((c) => c.student.fullName).sort();
  assert.deepEqual(childNames, ["Aarav Sharma", "Kavya Sharma"]);

  // Auto-linking a 3rd sibling by matching parent phone
  const { findOrCreateGuardian, linkStudentToGuardian } = await import("../src/lib/guardian-helper.ts");
  await prisma.$transaction(async (tx) => {
    const g = await findOrCreateGuardian(tx, {
      fullName: "Rajesh Sharma",
      phone: "+91 98450 11223",
    });
    assert.equal(g.id, parentUser.linkedEntityId);
    const thirdChild = await tx.student.findFirst({ where: { admissionNo: "SPS-2026-002" } });
    if (thirdChild) {
      await linkStudentToGuardian(tx, { studentId: thirdChild.id, guardianId: g.id });
    }
  });
  const afterLinks = await prisma.parentStudentLink.count({
    where: { guardianId: parentUser.linkedEntityId },
  });
  assert.equal(afterLinks, 3);

  await prisma.$disconnect();
  if (fs.existsSync(testDb)) fs.unlinkSync(testDb);
});
