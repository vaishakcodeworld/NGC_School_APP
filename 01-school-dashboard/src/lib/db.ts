import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import {
  generateEd25519KeyPair,
  hashPassword,
  signLicenceDocument,
} from "./auth.ts";
import { EDITION_MODULES } from "./entitlements.ts";
import type { EditionCode } from "./shared-types.ts";

declare global {
  // eslint-disable-next-line no-var
  var __ngcPrisma: PrismaClient | undefined;
  // eslint-disable-next-line no-var
  var __ngcSeeded: Promise<void> | undefined;
}

export function resolveWorkspaceRoot(): string {
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, "prisma", "schema.local.prisma"))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

export function getDataDir(): string {
  const root = resolveWorkspaceRoot();
  const dataDir = path.join(root, "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return dataDir;
}

export function resolveDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL;
  if (raw) {
    if (raw.startsWith("file:./") || raw.startsWith("file:../")) {
      return `file:${path.resolve(resolveWorkspaceRoot(), raw.slice(5))}`;
    }
    return raw;
  }
  const edition = (process.env.NGC_EDITION || "school_dashboard") as EditionCode;
  const fileName =
    edition === "school_dashboard"
      ? "school_dashboard.db"
      : edition === "school_crm"
      ? "school_crm.db"
      : "school_erp.db";
  return `file:${path.join(getDataDir(), fileName)}`;
}

export function getRuntimeSecrets(): { sessionSecret: string; encryptionKey: string } {
  if (process.env.JWT_ACCESS_SECRET && process.env.CREDENTIALS_ENCRYPTION_KEY) {
    return {
      sessionSecret: process.env.JWT_ACCESS_SECRET,
      encryptionKey: process.env.CREDENTIALS_ENCRYPTION_KEY,
    };
  }
  const secretsFile = path.join(getDataDir(), ".runtime-secrets.json");
  if (fs.existsSync(secretsFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(secretsFile, "utf8"));
      if (parsed.sessionSecret && parsed.encryptionKey) return parsed;
    } catch {
      // regenerate below
    }
  }
  const generated = {
    sessionSecret: crypto.randomBytes(32).toString("hex"),
    encryptionKey: crypto.randomBytes(32).toString("hex"),
  };
  fs.writeFileSync(secretsFile, JSON.stringify(generated, null, 2), "utf8");
  return generated;
}

export function getOrCreateLocalIssuerKeys(): { publicKeyPem: string; privateKeyPem: string } {
  const keysFile = path.join(getDataDir(), ".issuer-ed25519-keys.json");
  if (fs.existsSync(keysFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(keysFile, "utf8"));
      if (parsed.publicKeyPem && parsed.privateKeyPem) return parsed;
    } catch {
      // regenerate below
    }
  }
  const pair = generateEd25519KeyPair();
  fs.writeFileSync(keysFile, JSON.stringify(pair, null, 2), "utf8");
  return pair;
}

export function getPrisma(): PrismaClient {
  const resolved = resolveDatabaseUrl();
  process.env.DATABASE_URL = resolved;
  if (!global.__ngcPrisma) {
    global.__ngcPrisma = new PrismaClient({
      datasources: {
        db: { url: resolved },
      },
    });
  }
  return global.__ngcPrisma;
}

export const prisma = getPrisma();

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!global.__ngcSeeded) {
    global.__ngcSeeded = runIdempotentSeed().catch((err) => {
      global.__ngcSeeded = undefined;
      throw err;
    });
  }
  return global.__ngcSeeded;
}

async function ensureSiblingDemoSeeded(): Promise<void> {
  const existingSibling = await prisma.student.findUnique({
    where: { admissionNo: "SPS-2026-009" },
  });
  if (existingSibling) return;

  const ay = await prisma.academicYear.findFirst({ where: { isCurrent: true } });
  const parentUser = await prisma.user.findUnique({
    where: { email: "parent@sunrise.edu.in" },
  });
  if (!ay || !parentUser?.linkedEntityId) return;

  let cls = await prisma.schoolClass.findFirst({
    where: { name: "Grade 4", academicYearId: ay.id },
  });
  if (!cls) {
    cls = await prisma.schoolClass.create({
      data: { name: "Grade 4", academicYearId: ay.id },
    });
  }
  let sec = await prisma.section.findFirst({
    where: { name: "B", classId: cls.id },
  });
  if (!sec) {
    sec = await prisma.section.create({
      data: { name: "B", classId: cls.id },
    });
  }

  const kavya = await prisma.student.create({
    data: {
      admissionNo: "SPS-2026-009",
      fullName: "Kavya Sharma",
      gender: "Female",
      dob: new Date("2017-07-18T00:00:00Z"),
      bloodGroup: "O+",
      address: "Indiranagar, Bengaluru",
      house: "Sapphire",
      status: "active",
    },
  });
  await prisma.studentEnrollment.create({
    data: {
      studentId: kavya.id,
      academicYearId: ay.id,
      sectionId: sec.id,
      rollNo: "09",
      status: "active",
    },
  });
  await prisma.parentStudentLink.create({
    data: {
      studentId: kavya.id,
      guardianId: parentUser.linkedEntityId,
      isPrimary: true,
    },
  });
  await prisma.studentAttendance.create({
    data: {
      studentId: kavya.id,
      dateKey: new Date().toISOString().slice(0, 10),
      status: "present",
      updatedBy: "Dr. Ananya Rao",
    },
  });
  const inv = await prisma.feeInvoice.create({
    data: {
      invoiceNo: "INV-26-109",
      studentId: kavya.id,
      feeHead: "Annual Tuition & Term Fee",
      amountDue: 38000,
      dueDate: new Date("2026-07-15T00:00:00Z"),
      status: "partial",
    },
  });
  const pay = await prisma.feePayment.create({
    data: {
      receiptNo: "REC-26-1049",
      idempotencyKey: "seed-pay-SPS-2026-009",
      studentId: kavya.id,
      invoiceId: inv.id,
      feeHead: "Annual Tuition & Term Fee",
      amount: 22000,
      method: "UPI",
      status: "completed",
      recordedBy: "Raghavendra Bhat",
    },
  });
  await prisma.financialLedgerEntry.create({
    data: {
      entryType: "credit",
      referenceId: pay.id,
      description: "Fee Receipt REC-26-1049 (Kavya Sharma)",
      amount: 22000,
      createdBy: "Raghavendra Bhat",
    },
  });
}

async function runIdempotentSeed(): Promise<void> {
  const existingProfile = await prisma.schoolProfile.findFirst();
  if (existingProfile) {
    await ensureSiblingDemoSeeded();
    return;
  }

  const edition = (
    process.env.NGC_EDITION === "school_dashboard" ||
    process.env.NGC_EDITION === "school_crm" ||
    process.env.NGC_EDITION === "school_erp"
      ? process.env.NGC_EDITION
      : "school_dashboard"
  ) as EditionCode;

  const issuerKeys = getOrCreateLocalIssuerKeys();
  const validFrom = "2026-04-01";
  const validUntil = "2027-03-31";
  const deploymentId = process.env.NGC_DEPLOYMENT_ID || `ngc-${edition}-2026`;
  const enabledModules = EDITION_MODULES[edition];

  const signedLicence = signLicenceDocument(
    {
      deployment_id: deploymentId,
      school_name: "Sunrise Public School",
      edition,
      edition_version: "1.0",
      licence_status: "active",
      valid_from: validFrom,
      valid_until: validUntil,
      grace_days: Number(process.env.NGC_GRACE_DAYS ?? 30),
      max_students: edition === "school_dashboard" ? 500 : edition === "school_crm" ? 2000 : 10000,
      max_users: edition === "school_dashboard" ? 50 : edition === "school_crm" ? 200 : 1000,
      enabled_modules: enabledModules,
      addons: [],
      product_version: "5.0.0",
    },
    issuerKeys.privateKeyPem
  );

  await prisma.schoolProfile.create({
    data: {
      schoolName: "Sunrise Public School",
      shortName: "SPS",
      board: "CBSE",
      academicYear: "2026-27",
      address: "14th Cross, Indiranagar, Bengaluru, Karnataka 560038",
      phone: "+91 80 2525 8899",
      email: "office@sunriseschool.edu.in",
      currency: "INR",
      timezone: "Asia/Kolkata",
      defaultLocale: "en",
      primaryColor: "#4f46e5",
      secondaryColor: "#0d9488",
    },
  });

  await prisma.licenceRecord.create({
    data: {
      deploymentId: signedLicence.deployment_id,
      edition: signedLicence.edition,
      editionVersion: signedLicence.edition_version,
      status: signedLicence.licence_status,
      validFrom: new Date(`${validFrom}T00:00:00Z`),
      validUntil: new Date(`${validUntil}T23:59:59Z`),
      graceDays: signedLicence.grace_days,
      maxStudents: signedLicence.max_students,
      maxUsers: signedLicence.max_users,
      enabledModules: JSON.stringify(signedLicence.enabled_modules),
      addons: JSON.stringify(signedLicence.addons),
      rawSignature: signedLicence.signature,
      publicKeyPem: issuerKeys.publicKeyPem,
    },
  });

  // Academic Year, Classes & Sections
  const ay = await prisma.academicYear.create({
    data: {
      name: "2026-27",
      startDate: new Date("2026-04-01T00:00:00Z"),
      endDate: new Date("2027-03-31T23:59:59Z"),
      isCurrent: true,
      isClosed: false,
    },
  });

  const classNames = ["Grade 1", "Grade 4", "Grade 6", "Grade 7", "Grade 8", "Grade 9", "Grade 10"];
  const sectionMap = new Map<string, string>();
  for (const cname of classNames) {
    const cls = await prisma.schoolClass.create({
      data: { name: cname, academicYearId: ay.id },
    });
    for (const secName of ["A", "B"]) {
      const sec = await prisma.section.create({
        data: { name: secName, classId: cls.id },
      });
      sectionMap.set(`${cname}-${secName}`, sec.id);
    }
  }

  await prisma.subject.createMany({
    data: [
      { code: "MAT101", name: "Mathematics", className: "Grade 8", teacher: "Ramesh Kulkarni" },
      { code: "SCI101", name: "Science", className: "Grade 8", teacher: "Meenakshi Iyer" },
      { code: "ENG101", name: "English", className: "Grade 6", teacher: "Kavitha Nair" },
      { code: "KAN101", name: "Kannada", className: "Grade 6", teacher: "Suresh Gowda" },
      { code: "SOC101", name: "Social Studies", className: "Grade 9", teacher: "Arvind Deshmukh" },
    ],
  });

  // Guardians & Students
  const seedStudents = [
    {
      adm: "SPS-2026-001",
      name: "Aarav Sharma",
      cls: "Grade 8",
      sec: "A",
      gender: "Male",
      dob: "2013-04-14",
      guardian: "Rajesh Sharma",
      phone: "+91 98450 11223",
      email: "parent@sunrise.edu.in",
      address: "Indiranagar, Bengaluru",
      bloodGroup: "O+",
      house: "Sapphire",
      due: 45000,
      paid: 45000,
      attStatus: "present",
    },
    {
      adm: "SPS-2026-002",
      name: "Ananya Gowda",
      cls: "Grade 6",
      sec: "B",
      gender: "Female",
      dob: "2015-08-22",
      guardian: "Mahesh Gowda",
      phone: "+91 98451 22334",
      email: "mahesh.g@example.in",
      address: "Jayanagar, Bengaluru",
      bloodGroup: "A+",
      house: "Emerald",
      due: 42000,
      paid: 28000,
      attStatus: "present",
    },
    {
      adm: "SPS-2026-003",
      name: "Vihaan Reddy",
      cls: "Grade 10",
      sec: "A",
      gender: "Male",
      dob: "2011-01-19",
      guardian: "Srinivas Reddy",
      phone: "+91 98802 33445",
      email: "srinivas.r@example.in",
      address: "HSR Layout, Bengaluru",
      bloodGroup: "B+",
      house: "Ruby",
      due: 52000,
      paid: 52000,
      attStatus: "present",
    },
    {
      adm: "SPS-2026-004",
      name: "Diya Menon",
      cls: "Grade 4",
      sec: "A",
      gender: "Female",
      dob: "2017-11-05",
      guardian: "Priya Menon",
      phone: "+91 99001 44556",
      email: "priya.m@example.in",
      address: "Koramangala, Bengaluru",
      bloodGroup: "AB+",
      house: "Topaz",
      due: 38000,
      paid: 20000,
      attStatus: "late",
    },
    {
      adm: "SPS-2026-005",
      name: "Kabir Verma",
      cls: "Grade 9",
      sec: "B",
      gender: "Male",
      dob: "2012-06-30",
      guardian: "Vikram Verma",
      phone: "+91 97400 55667",
      email: "vikram.v@example.in",
      address: "Whitefield, Bengaluru",
      bloodGroup: "O-",
      house: "Sapphire",
      due: 48000,
      paid: 48000,
      attStatus: "present",
    },
    {
      adm: "SPS-2026-006",
      name: "Meera Kulkarni",
      cls: "Grade 7",
      sec: "A",
      gender: "Female",
      dob: "2014-03-11",
      guardian: "Anand Kulkarni",
      phone: "+91 98455 66778",
      email: "anand.k@example.in",
      address: "Malleshwaram, Bengaluru",
      bloodGroup: "B-",
      house: "Emerald",
      due: 44000,
      paid: 30000,
      attStatus: "present",
    },
    {
      adm: "SPS-2026-007",
      name: "Rohan Iyer",
      cls: "Grade 1",
      sec: "A",
      gender: "Male",
      dob: "2020-02-09",
      guardian: "Karthik Iyer",
      phone: "+91 98860 77889",
      email: "karthik.i@example.in",
      address: "Domlur, Bengaluru",
      bloodGroup: "A-",
      house: "Ruby",
      due: 35000,
      paid: 35000,
      attStatus: "absent",
    },
    {
      adm: "SPS-2026-008",
      name: "Sana Fathima",
      cls: "Grade 8",
      sec: "B",
      gender: "Female",
      dob: "2013-09-25",
      guardian: "Imran Khan",
      phone: "+91 99800 88990",
      email: "imran.k@example.in",
      address: "Frazer Town, Bengaluru",
      bloodGroup: "O+",
      house: "Topaz",
      due: 45000,
      paid: 45000,
      attStatus: "present",
    },
    {
      adm: "SPS-2026-009",
      name: "Kavya Sharma",
      cls: "Grade 4",
      sec: "B",
      gender: "Female",
      dob: "2017-07-18",
      guardian: "Rajesh Sharma",
      phone: "+91 98450 11223",
      email: "parent@sunrise.edu.in",
      address: "Indiranagar, Bengaluru",
      bloodGroup: "O+",
      house: "Sapphire",
      due: 38000,
      paid: 22000,
      attStatus: "present",
    },
  ];

  const todayKey = new Date().toISOString().slice(0, 10);
  let primaryGuardianId = "";
  const guardianCache = new Map<string, string>();
  const createdStudentIds: { id: string; name: string; adm: string }[] = [];

  for (let i = 0; i < seedStudents.length; i++) {
    const s = seedStudents[i];
    const student = await prisma.student.create({
      data: {
        admissionNo: s.adm,
        fullName: s.name,
        gender: s.gender,
        dob: new Date(`${s.dob}T00:00:00Z`),
        bloodGroup: s.bloodGroup,
        address: s.address,
        house: s.house,
        status: "active",
      },
    });
    createdStudentIds.push({ id: student.id, name: student.fullName, adm: student.admissionNo });

    const secId = sectionMap.get(`${s.cls}-${s.sec}`)!;
    await prisma.studentEnrollment.create({
      data: {
        studentId: student.id,
        academicYearId: ay.id,
        sectionId: secId,
        rollNo: String(i + 1).padStart(2, "0"),
        status: "active",
      },
    });

    const guardianKey = `${s.email || s.phone}`;
    let guardianId = guardianCache.get(guardianKey);
    if (!guardianId) {
      const guardian = await prisma.guardian.create({
        data: {
          fullName: s.guardian,
          phone: s.phone,
          email: s.email,
          relation: "Parent",
        },
      });
      guardianId = guardian.id;
      guardianCache.set(guardianKey, guardianId);
    }
    if (i === 0) {
      primaryGuardianId = guardianId;
    }

    await prisma.parentStudentLink.create({
      data: {
        studentId: student.id,
        guardianId,
        isPrimary: true,
      },
    });

    await prisma.studentAttendance.create({
      data: {
        studentId: student.id,
        dateKey: todayKey,
        status: s.attStatus,
        updatedBy: "Dr. Ananya Rao",
      },
    });

    const invStatus = s.paid >= s.due ? "paid" : s.paid > 0 ? "partial" : "pending";
    const invoice = await prisma.feeInvoice.create({
      data: {
        invoiceNo: `INV-26-${String(101 + i)}`,
        studentId: student.id,
        feeHead: "Annual Tuition & Term Fee",
        amountDue: s.due,
        dueDate: new Date("2026-07-15T00:00:00Z"),
        status: invStatus,
      },
    });

    if (s.paid > 0) {
      const receiptNo = `REC-26-${1040 + i}`;
      const pay = await prisma.feePayment.create({
        data: {
          receiptNo,
          idempotencyKey: `seed-pay-${s.adm}`,
          studentId: student.id,
          invoiceId: invoice.id,
          feeHead: "Annual Tuition & Term Fee",
          amount: s.paid,
          method: i % 2 === 0 ? "UPI" : "NetBanking",
          status: "completed",
          recordedBy: "Raghavendra Bhat",
        },
      });
      await prisma.financialLedgerEntry.create({
        data: {
          entryType: "credit",
          referenceId: pay.id,
          description: `Fee Receipt ${receiptNo} (${s.name})`,
          amount: s.paid,
          createdBy: "Raghavendra Bhat",
        },
      });
    }
  }

  // Staff
  await prisma.staffProfile.createMany({
    data: [
      {
        employeeId: "EMP-101",
        fullName: "Dr. Ananya Rao",
        department: "Administration",
        designation: "Principal",
        phone: "+91 98450 00101",
        email: "principal@sunrise.edu.in",
        joiningDate: new Date("2019-04-01T00:00:00Z"),
        status: "active",
        baseSalary: 95000,
      },
      {
        employeeId: "EMP-102",
        fullName: "Ramesh Kulkarni",
        department: "Mathematics",
        designation: "Senior PGT",
        phone: "+91 98450 00102",
        email: "teacher@sunrise.edu.in",
        joiningDate: new Date("2020-06-15T00:00:00Z"),
        assignedClass: "Grade 8",
        status: "active",
        baseSalary: 58000,
      },
      {
        employeeId: "EMP-103",
        fullName: "Meenakshi Iyer",
        department: "Science",
        designation: "TGT Science",
        phone: "+91 98450 00103",
        email: "meenakshi@sunrise.edu.in",
        joiningDate: new Date("2021-05-10T00:00:00Z"),
        assignedClass: "Grade 8",
        status: "active",
        baseSalary: 52000,
      },
      {
        employeeId: "EMP-104",
        fullName: "Kavitha Nair",
        department: "Languages",
        designation: "English & Kannada Lead",
        phone: "+91 98450 00104",
        email: "kavitha@sunrise.edu.in",
        joiningDate: new Date("2022-07-01T00:00:00Z"),
        assignedClass: "Grade 6",
        status: "on_leave",
        baseSalary: 46000,
      },
      {
        employeeId: "EMP-105",
        fullName: "Raghavendra Bhat",
        department: "Finance",
        designation: "Senior Accountant",
        phone: "+91 98450 00105",
        email: "accountant@sunrise.edu.in",
        joiningDate: new Date("2018-03-12T00:00:00Z"),
        status: "active",
        baseSalary: 55000,
      },
    ],
  });

  // Users with real scrypt hashes for all RBAC roles
  await prisma.user.createMany({
    data: [
      {
        email: "owner@sunrise.edu.in",
        phone: "+91 98450 00100",
        passwordHash: hashPassword("Owner@2026"),
        fullName: "Vikramaditya Hegde",
        role: "owner",
        twoFactorOn: true,
      },
      {
        email: "principal@sunrise.edu.in",
        phone: "+91 98450 00101",
        passwordHash: hashPassword("Principal@2026"),
        fullName: "Dr. Ananya Rao",
        role: "principal",
        twoFactorOn: true,
      },
      {
        email: "accountant@sunrise.edu.in",
        phone: "+91 98450 00105",
        passwordHash: hashPassword("Accountant@2026"),
        fullName: "Raghavendra Bhat",
        role: "accountant",
        twoFactorOn: true,
      },
      {
        email: "teacher@sunrise.edu.in",
        phone: "+91 98450 00102",
        passwordHash: hashPassword("Teacher@2026"),
        fullName: "Ramesh Kulkarni",
        role: "teacher",
        assignedClasses: JSON.stringify(["Grade 8", "Grade 6"]),
      },
      {
        email: "parent@sunrise.edu.in",
        phone: "+91 98450 11223",
        passwordHash: hashPassword("Parent@2026"),
        fullName: "Rajesh Sharma",
        role: "parent",
        linkedEntityId: primaryGuardianId,
      },
      {
        email: "driver@sunrise.edu.in",
        phone: "+91 98450 00201",
        passwordHash: hashPassword("Driver@2026"),
        fullName: "Basavaraj M.",
        role: "driver",
      },
      {
        email: "gatekeeper@sunrise.edu.in",
        phone: "+91 98450 00202",
        passwordHash: hashPassword("Gate@2026"),
        fullName: "Manjunath K.",
        role: "gatekeeper",
      },
    ],
  });

  // Edition 2 CRM Enquiries
  await prisma.enquiry.createMany({
    data: [
      {
        studentName: "Reyansh Joshi",
        parentName: "Deepak Joshi",
        phone: "+91 98452 10001",
        interestedClass: "Grade 5",
        leadSource: "Website",
        counsellor: "Sneha R.",
        stage: "new_enquiry",
        followUpDate: "2026-12-22",
      },
      {
        studentName: "Ishita Gupta",
        parentName: "Neha Gupta",
        phone: "+91 98452 10002",
        interestedClass: "Grade 2",
        leadSource: "Walk-in",
        counsellor: "Sneha R.",
        stage: "visit_scheduled",
        followUpDate: "2026-12-23",
      },
      {
        studentName: "Arjun Shetty",
        parentName: "Prakash Shetty",
        phone: "+91 98452 10003",
        interestedClass: "Grade 7",
        leadSource: "Referral",
        counsellor: "Kiran M.",
        stage: "application_submitted",
        followUpDate: "2026-12-22",
      },
      {
        studentName: "Nandini Rao",
        parentName: "Sathish Rao",
        phone: "+91 98452 10004",
        interestedClass: "Grade 1",
        leadSource: "Social Media",
        counsellor: "Sneha R.",
        stage: "selected",
        followUpDate: "2026-12-24",
      },
      {
        studentName: "Devansh Patil",
        parentName: "Sanjay Patil",
        phone: "+91 98452 10005",
        interestedClass: "Grade 6",
        leadSource: "Campaign",
        counsellor: "Kiran M.",
        stage: "fee_pending",
        followUpDate: "2026-12-21",
      },
      {
        studentName: "Tanya Deshpande",
        parentName: "Aditi Deshpande",
        phone: "+91 98452 10006",
        interestedClass: "Grade 3",
        leadSource: "Walk-in",
        counsellor: "Sneha R.",
        stage: "contacted",
        followUpDate: "2026-12-25",
      },
    ],
  });

  // Notices
  await prisma.notice.createMany({
    data: [
      {
        title: "Q1 Unit Assessment Schedule Released (Grades 6–10)",
        body: "Timetable published on notice board and Parent Portal. Assessments begin 4th January.",
        audience: "All",
        channel: "In-App",
        priority: "urgent",
        publishedBy: "Dr. Ananya Rao",
      },
      {
        title: "Parent-Teacher Meeting (PTM) Slot Booking Open",
        body: "Parents can reserve 15-minute slots for Saturday between 9:00 AM and 1:00 PM.",
        audience: "Parents",
        channel: "WhatsApp",
        priority: "normal",
        publishedBy: "Dr. Ananya Rao",
      },
      {
        title: "Kannada Rajyotsava Cultural Rehearsals",
        body: "Selected students in Grades 4–9 assemble in the auditorium at 3:15 PM.",
        audience: "Students",
        channel: "In-App",
        priority: "normal",
        publishedBy: "Kavitha Nair",
      },
    ],
  });

  // Homework
  await prisma.homework.createMany({
    data: [
      {
        title: "Quadratic Equations Practice Set 4",
        subject: "Mathematics",
        className: "Grade 8",
        section: "A",
        teacherName: "Ramesh Kulkarni",
        dueDate: "2026-12-24",
        description: "Complete exercises 4.2 (questions 1–10) in the homework notebook.",
        submissions: 28,
        totalCount: 34,
      },
      {
        title: "Photosynthesis & Stomata Diagram",
        subject: "Science",
        className: "Grade 8",
        section: "B",
        teacherName: "Meenakshi Iyer",
        dueDate: "2026-12-23",
        description: "Draw and label chloroplast structure with 5 key observations.",
        submissions: 31,
        totalCount: 35,
      },
      {
        title: "Kannada Essay: Namma Bengaluru",
        subject: "Kannada",
        className: "Grade 6",
        section: "B",
        teacherName: "Kavitha Nair",
        dueDate: "2026-12-26",
        description: "Write 250 words in Kannada on heritage parks and lakes.",
        submissions: 22,
        totalCount: 32,
      },
    ],
  });

  // Timetable
  const ttRows = [
    { day: "Mon", p1: "Math", p2: "Science", p3: "English", p4: "Kannada", p5: "History", p6: "Sports" },
    { day: "Tue", p1: "Science", p2: "Math", p3: "Hindi", p4: "Computer", p5: "English", p6: "Library" },
    { day: "Wed", p1: "English", p2: "Kannada", p3: "Math", p4: "Science", p5: "Geography", p6: "Art" },
    { day: "Thu", p1: "Math", p2: "Computer", p3: "Science", p4: "English", p5: "Hindi", p6: "Lab" },
    { day: "Fri", p1: "Kannada", p2: "Math", p3: "History", p4: "Science", p5: "English", p6: "Club" },
  ];
  for (const row of ttRows) {
    const subjects = [row.p1, row.p2, row.p3, row.p4, row.p5, row.p6];
    for (let p = 0; p < subjects.length; p++) {
      await prisma.timetableSlot.create({
        data: {
          className: "Grade 8",
          section: "A",
          dayOfWeek: row.day,
          periodNo: p + 1,
          subject: subjects[p],
          teacherName: p % 2 === 0 ? "Ramesh Kulkarni" : "Meenakshi Iyer",
          room: `Room 20${p + 1}`,
        },
      });
    }
  }

  // Exams & Marks
  const exam = await prisma.exam.create({
    data: {
      name: "Mid-Term Assessment 2026",
      examType: "midterm",
      className: "Grade 8",
      academicYear: "2026-27",
      startDate: "2026-10-12",
      status: "published",
    },
  });
  await prisma.examMark.createMany({
    data: [
      {
        examId: exam.id,
        studentId: createdStudentIds[0].id,
        subject: "Mathematics",
        marksObtained: 92,
        maxMarks: 100,
        grade: "A1",
      },
      {
        examId: exam.id,
        studentId: createdStudentIds[0].id,
        subject: "Science",
        marksObtained: 88,
        maxMarks: 100,
        grade: "A2",
      },
      {
        examId: exam.id,
        studentId: createdStudentIds[7].id,
        subject: "Mathematics",
        marksObtained: 95,
        maxMarks: 100,
        grade: "A1",
      },
    ],
  });

  // Workflows & ERP Ops
  await prisma.workflowRequest.createMany({
    data: [
      {
        workflowType: "fee_concession",
        title: "Sibling Fee Concession (15%) — Grade 6",
        requesterName: "Raghavendra Bhat",
        requesterRole: "accountant",
        status: "pending",
        details: "Second sibling enrolled in Grade 4; policy eligible for 15% tuition concession.",
      },
      {
        workflowType: "leave_approval",
        title: "Medical Leave (3 Days) — Kavitha Nair",
        requesterName: "Kavitha Nair",
        requesterRole: "teacher",
        status: "pending",
        details: "22 Dec to 24 Dec; substitute assigned for Grade 6 English.",
      },
    ],
  });

  await prisma.transportRoute.createMany({
    data: [
      {
        routeName: "Route 01 — Indiranagar / Domlur",
        busNo: "KA-01-NG-4401",
        driverName: "Basavaraj M.",
        driverPhone: "+91 98450 00201",
        studentsCount: 42,
        status: "On Route",
        eta: "08:15 AM",
      },
      {
        routeName: "Route 02 — Whitefield / Marathahalli",
        busNo: "KA-01-NG-4402",
        driverName: "Venkatesh R.",
        driverPhone: "+91 98450 00204",
        studentsCount: 38,
        status: "At Campus",
        eta: "Arrived",
      },
      {
        routeName: "Route 03 — Jayanagar / BTM",
        busNo: "KA-01-NG-4403",
        driverName: "Suresh K.",
        driverPhone: "+91 98450 00205",
        studentsCount: 36,
        status: "On Route",
        eta: "08:25 AM",
      },
    ],
  });

  await prisma.visitorLog.createMany({
    data: [
      {
        visitorName: "Deepak Joshi",
        phone: "+91 98452 10001",
        purpose: "Admission Campus Tour",
        meetingWith: "Sneha R. (Admissions)",
        pickupOtp: "482910",
        status: "checked_in",
      },
      {
        visitorName: "Rajesh Sharma",
        phone: "+91 98450 11223",
        purpose: "Early Pickup — Aarav Sharma",
        meetingWith: "Class Teacher (Grade 8A)",
        pickupOtp: "739104",
        status: "checked_out",
      },
    ],
  });

  await prisma.libraryBook.createMany({
    data: [
      {
        isbn: "978-81-7371-146-6",
        title: "Wings of Fire",
        author: "A.P.J. Abdul Kalam",
        category: "Biography",
        totalCopies: 15,
        issuedCopies: 11,
      },
      {
        isbn: "978-0-14-017739-8",
        title: "Malgudi Days",
        author: "R.K. Narayan",
        category: "Fiction",
        totalCopies: 20,
        issuedCopies: 14,
      },
      {
        isbn: "978-93-5283-451-2",
        title: "NCERT Mathematics Class 8",
        author: "NCERT",
        category: "Textbook",
        totalCopies: 40,
        issuedCopies: 32,
      },
    ],
  });

  await prisma.hostelRoom.createMany({
    data: [
      { building: "Cauvery Block (Boys)", roomNo: "CB-101", capacity: 4, occupied: 3, wardenName: "Prashanth Rao" },
      { building: "Sharavathi Block (Girls)", roomNo: "SB-204", capacity: 4, occupied: 4, wardenName: "Lakshmi Devi" },
    ],
  });

  await prisma.inventoryItem.createMany({
    data: [
      { sku: "LAB-MIC-01", name: "Compound Microscope 1000x", category: "Science Lab", quantity: 24, reorderLevel: 5, location: "Biology Lab" },
      { sku: "IT-PROJ-04", name: "Interactive Smart Projector", category: "IT Assets", quantity: 14, reorderLevel: 3, location: "Block B Classrooms" },
      { sku: "SPO-CRK-02", name: "Junior Cricket Kit", category: "Sports", quantity: 6, reorderLevel: 4, location: "Sports Room" },
    ],
  });

  await prisma.certificateRecord.create({
    data: {
      certificateNo: "CERT-BON-2026-001",
      certType: "Bonafide",
      studentId: createdStudentIds[0].id,
      issuedBy: "Dr. Ananya Rao",
      verificationHash: crypto.createHash("sha256").update(`CERT-BON-2026-001:${createdStudentIds[0].adm}`).digest("hex").slice(0, 16),
    },
  });

  await prisma.auditLog.create({
    data: {
      actorName: "System Installer",
      role: "owner",
      action: "INIT_SCHOOL_DB",
      entity: "licence_records",
      details: `Initialized persistent database for edition ${edition} (Ed25519 signed licence active)`,
    },
  });
}
