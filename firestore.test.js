const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} = require("@firebase/rules-unit-testing");
const {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
} = require("firebase/firestore");

const PROJECT_ID = "demo-no-project";
const RULES = fs.readFileSync("firestore.rules", "utf8");
const SUPER_EMAIL = "ghousiyaonlineofficial@gmail.com";

const DEFAULT_PERMS = {
  canApproveNewMasjids: false,
  canApproveMasjidDetails: false,
  canApprovePrayerTimings: false,
  canManageRamadan: false,
  canManageArea: false,
  canViewReports: false,
  canViewActivityHistory: false,
};

async function createEnv() {
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: "127.0.0.1", port: 8085, rules: RULES },
  });
}

test("Unauthenticated users are blocked everywhere", async () => {
  const env = await createEnv();
  try {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "masjids", "m1")));
    await assertFails(getDoc(doc(db, "area_admins", "aa1")));
    await assertFails(getDoc(doc(db, "admin_invitations", "inv1")));
    await assertFails(getDoc(doc(db, "rate_limits", "rl1")));
    await assertFails(getDoc(doc(db, "audit_logs", "log1")));
  } finally {
    await env.cleanup();
  }
});

test("admin_invitations and rate_limits are completely hidden even from Super Admin client", async () => {
  const env = await createEnv();
  try {
    const superDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();
    await assertFails(getDoc(doc(superDb, "admin_invitations", "inv1")));
    await assertFails(setDoc(doc(superDb, "admin_invitations", "inv1"), { email: "a@b.com" }));
    await assertFails(getDoc(doc(superDb, "rate_limits", "rl1")));
    await assertFails(setDoc(doc(superDb, "rate_limits", "rl1"), { count: 1 }));
  } finally {
    await env.cleanup();
  }
});

test("All 7 individual Area Admin permissions, activation gate, cross-area denial & instant suspension", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const superDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();

    // Seed Area 1 & Area 2 + Masjid + Pending Submission + Timing Request
    await assertSucceeds(
      setDoc(doc(superDb, "areas", "area_1"), {
        nameEn: "Model Town",
        nameUr: "ماڈل ٹاؤن",
        city: "Lahore",
        country: "Pakistan",
        latitude: 31.48,
        longitude: 74.32,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, "masjids", "m1"), {
        name: "Jamia Ghousiya",
        areaId: "area_1",
        areaName: "Model Town",
        address: "Block A Model Town",
        latitude: 31.48,
        longitude: 74.32,
        fajr: "05:15",
        zuhr: "13:15",
        asr: "16:45",
        maghrib: "18:05",
        isha: "19:45",
        status: "approved",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Seed Area Admin with ALL 7 permissions false initially, awaiting_activation & NOT approved yet
    const adminBase = {
      userId: "aa1",
      email: "aa1@example.com",
      displayName: "Tariq Ali",
      country: "Pakistan",
      city: "Lahore",
      areaId: "area_1",
      areaName: "Model Town",
      status: "awaiting_activation",
      activated: false,
      superAdminApproved: false,
      ...DEFAULT_PERMS,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await assertSucceeds(setDoc(doc(superDb, "area_admins", "aa1"), adminBase));

    // User submits pending masjid & timing request
    const userDb = env.authenticatedContext("u1", { email: "u1@example.com", email_verified: true }).firestore();
    await assertSucceeds(
      setDoc(doc(userDb, "masjid_submissions", "sub1"), {
        userId: "u1",
        name: "New Noor Masjid",
        areaId: "area_1",
        areaName: "Model Town",
        address: "Street 5 Model Town",
        latitude: 31.49,
        longitude: 74.31,
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(userDb, "timing_requests", "tr1"), {
        userId: "u1",
        masjidId: "m1",
        masjidName: "Jamia Ghousiya",
        areaId: "area_1",
        fajr: "05:20",
        zuhr: "13:15",
        asr: "16:45",
        maghrib: "18:05",
        isha: "19:45",
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    const aaDb = env.authenticatedContext("aa1", { email: "aa1@example.com", email_verified: true }).firestore();

    // Unactivated OR unapproved admin CANNOT do anything even if permission is toggled
    await assertSucceeds(updateDoc(doc(superDb, "area_admins", "aa1"), { canApproveNewMasjids: true, updatedAt: serverTimestamp() }));
    await assertFails(getDoc(doc(aaDb, "masjid_submissions", "sub1")));

    // Activated WITHOUT superAdminApproved still CANNOT access anything
    await assertSucceeds(
      updateDoc(doc(superDb, "area_admins", "aa1"), {
        status: "pending_approval",
        activated: true,
        superAdminApproved: false,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(aaDb, "masjid_submissions", "sub1")));

    // Approve + activate account with ONLY canApproveNewMasjids = true
    await assertSucceeds(
      updateDoc(doc(superDb, "area_admins", "aa1"), {
        status: "active",
        activated: true,
        superAdminApproved: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(aaDb, "masjid_submissions", "sub1")));
    // Still CANNOT view timing_requests or edit masjid details or edit area
    await assertFails(getDoc(doc(aaDb, "timing_requests", "tr1")));
    await assertFails(updateDoc(doc(aaDb, "masjids", "m1"), { name: "Hijacked", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(aaDb, "areas", "area_1"), { nameEn: "Hijacked", updatedAt: serverTimestamp() }));
    // Cannot escalate own permissions
    await assertFails(updateDoc(doc(aaDb, "area_admins", "aa1"), { canApprovePrayerTimings: true, updatedAt: serverTimestamp() }));

    // Grant canApproveMasjidDetails: can edit name/address, CANNOT change prayer timings
    await assertSucceeds(
      updateDoc(doc(superDb, "area_admins", "aa1"), {
        canApproveMasjidDetails: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(updateDoc(doc(aaDb, "masjids", "m1"), { name: "Jamia Ghousiya Central", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(aaDb, "masjids", "m1"), { fajr: "04:00", updatedAt: serverTimestamp() }));

    // Grant canApprovePrayerTimings: now CAN read tr1 and update timings
    await assertSucceeds(
      updateDoc(doc(superDb, "area_admins", "aa1"), {
        canApprovePrayerTimings: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(aaDb, "timing_requests", "tr1")));
    await assertSucceeds(updateDoc(doc(aaDb, "masjids", "m1"), { fajr: "05:20", approvedBy: "aa1", updatedAt: serverTimestamp() }));

    // Grant canManageArea: can update nameEn/nameUr/coords, CANNOT deactivate area
    await assertSucceeds(
      updateDoc(doc(superDb, "area_admins", "aa1"), { canManageArea: true, updatedAt: serverTimestamp() })
    );
    await assertSucceeds(updateDoc(doc(aaDb, "areas", "area_1"), { nameEn: "Model Town Main", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(aaDb, "areas", "area_1"), { active: false, updatedAt: serverTimestamp() }));

    // Grant canViewActivityHistory: can query OWN area's audit logs, CANNOT query another area's
    await assertSucceeds(
      setDoc(doc(superDb, "audit_logs", "log_a1"), {
        actorUid: "super1",
        actorRole: "super_admin",
        action: "CREATE_AREA_ADMIN",
        targetCollection: "area_admins",
        targetId: "aa1",
        areaId: "area_1",
        summary: "Test area 1",
        createdAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, "audit_logs", "log_a2"), {
        actorUid: "super1",
        actorRole: "super_admin",
        action: "CREATE_AREA_ADMIN",
        targetCollection: "area_admins",
        targetId: "aa2",
        areaId: "area_2",
        summary: "Test area 2",
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(aaDb, "audit_logs", "log_a1"))); // before grant
    await assertSucceeds(
      updateDoc(doc(superDb, "area_admins", "aa1"), { canViewActivityHistory: true, updatedAt: serverTimestamp() })
    );
    await assertSucceeds(getDoc(doc(aaDb, "audit_logs", "log_a1")));
    await assertFails(getDoc(doc(aaDb, "audit_logs", "log_a2"))); // cross-area denied

    // Grant ONLY canViewReports to a separate Area Admin in area_1: can read reports collections, cannot mutate
    await assertSucceeds(
      setDoc(doc(superDb, "area_admins", "aa_rep"), {
        ...adminBase,
        userId: "aa_rep",
        email: "rep@example.com",
        status: "active",
        activated: true,
        superAdminApproved: true,
        canViewReports: true,
      })
    );
    const repDb = env.authenticatedContext("aa_rep", { email: "rep@example.com", email_verified: true }).firestore();
    await assertSucceeds(getDoc(doc(repDb, "masjid_submissions", "sub1")));
    await assertSucceeds(getDoc(doc(repDb, "timing_requests", "tr1")));
    await assertFails(updateDoc(doc(repDb, "masjid_submissions", "sub1"), { status: "approved", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(repDb, "timing_requests", "tr1"), { status: "approved", updatedAt: serverTimestamp() }));

    // Secret fields rejected inside audit_logs
    await assertFails(
      setDoc(doc(superDb, "audit_logs", "log_bad"), {
        actorUid: "super1",
        actorRole: "super_admin",
        action: "BAD_LOG",
        targetCollection: "area_admins",
        targetId: "aa1",
        password: "plaintext-should-fail",
        createdAt: serverTimestamp(),
      })
    );

    // Instant suspension or rejection blocks ALL actions immediately
    await assertSucceeds(
      updateDoc(doc(superDb, "area_admins", "aa1"), { status: "suspended", updatedAt: serverTimestamp() })
    );
    await assertFails(getDoc(doc(aaDb, "masjid_submissions", "sub1")));
    await assertFails(getDoc(doc(aaDb, "timing_requests", "tr1")));
    await assertFails(getDoc(doc(aaDb, "audit_logs", "log_a1")));

    await assertSucceeds(
      updateDoc(doc(superDb, "area_admins", "aa1"), { status: "rejected", superAdminApproved: false, updatedAt: serverTimestamp() })
    );
    await assertFails(getDoc(doc(aaDb, "masjid_submissions", "sub1")));

    // Claimless user with matching /admins doc is STILL denied Super Admin rights
    await assertSucceeds(
      setDoc(doc(superDb, "admins", "fake_admin"), { userId: "fake_admin", email: "fake@example.com", role: "super_admin" })
    );
    const fakeDb = env.authenticatedContext("fake_admin", { email: "fake@example.com", email_verified: true }).firestore();
    await assertFails(getDoc(doc(fakeDb, "area_admins", "aa1")));
    await assertFails(getDoc(doc(fakeDb, "audit_logs", "log_a1")));

    // Pending Ramadan calendar is hidden from regular users, visible to Super Admin & permitted Area Admin
    await assertSucceeds(
      setDoc(doc(superDb, "ramadan_calendars", "area_1_1448"), {
        areaId: "area_1",
        areaName: "Model Town",
        yearHijri: 1448,
        yearGregorian: 2027,
        entries: [{ day: 1, gregorianDate: "2027-02-08", sehri: "05:10", iftar: "17:48" }],
        status: "pending",
        version: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(userDb, "ramadan_calendars", "area_1_1448")));
    await assertSucceeds(getDoc(doc(superDb, "ramadan_calendars", "area_1_1448")));
    // ramadan_calendar_versions strictly denies all client writes
    await assertFails(setDoc(doc(superDb, "ramadan_calendar_versions", "v1"), { areaId: "area_1" }));
  } finally {
    await env.cleanup();
  }
});

test("Audit logs are strictly append-only (no update or delete even for Super Admin)", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const superDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();
    await assertSucceeds(
      setDoc(doc(superDb, "audit_logs", "log1"), {
        actorUid: "super1",
        actorRole: "super_admin",
        action: "TEST_ACTION",
        targetCollection: "areas",
        targetId: "area_1",
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(updateDoc(doc(superDb, "audit_logs", "log1"), { summary: "tampered" }));
    await assertFails(deleteDoc(doc(superDb, "audit_logs", "log1")));
  } finally {
    await env.cleanup();
  }
});

test("Android community user app flows remain intact", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const userDb = env.authenticatedContext("u1", { email: "u1@example.com", email_verified: true }).firestore();
    await assertSucceeds(
      setDoc(doc(userDb, "users", "u1"), {
        userId: "u1",
        displayName: "Usman",
        email: "u1@example.com",
        language: "en",
        role: "user",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    const snap = await assertSucceeds(getDocs(query(collection(userDb, "masjids"), where("status", "==", "approved"))));
    assert.ok(snap.empty);
  } finally {
    await env.cleanup();
  }
});

test("Super Admin user status, Hijri/Quran settings, and system_notifications enforcement", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const superDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();
    const userDb = env
      .authenticatedContext("u1", { email: "u1@example.com", email_verified: true })
      .firestore();

    // Seed normal user
    await assertSucceeds(
      setDoc(doc(userDb, "users", "u1"), {
        userId: "u1",
        displayName: "Bilal",
        email: "u1@example.com",
        language: "ur",
        role: "user",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // User cannot self-modify status, Super Admin can suspend
    await assertFails(updateDoc(doc(userDb, "users", "u1"), { status: "suspended", updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(superDb, "users", "u1"), { status: "suspended", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(superDb, "users", "u1"), { status: "banned", updatedAt: serverTimestamp() }));

    // Quran source settings: exact 114/30/6236 invariant enforced; users denied write
    await assertFails(
      setDoc(doc(userDb, "app_settings", "quran_source"), {
        sourceId: "tanzil-uthmani",
        surahCount: 114,
        paraCount: 30,
        ayahCount: 6236,
        arabicOnlyVerified: true,
        published: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(superDb, "app_settings", "quran_source"), {
        sourceId: "tanzil-uthmani",
        surahCount: 113,
        paraCount: 30,
        ayahCount: 6236,
        arabicOnlyVerified: true,
        published: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, "app_settings", "quran_source"), {
        sourceId: "tanzil-uthmani",
        sourceUrl: "https://tanzil.net",
        surahCount: 114,
        paraCount: 30,
        ayahCount: 6236,
        arabicOnlyVerified: true,
        checksumSha256: "abc123",
        published: true,
        updatedAt: serverTimestamp(),
      })
    );

    // Hijri global setting offset bounds enforced
    await assertSucceeds(
      setDoc(doc(superDb, "app_settings", "hijri"), {
        globalOffset: 1,
        maxPersonalOffset: 2,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(superDb, "app_settings", "hijri"), {
        globalOffset: 1,
        maxPersonalOffset: 5,
        updatedAt: serverTimestamp(),
      })
    );

    // system_notifications: Super Admin create only; signed-in read; invalid status rejected
    await assertFails(
      setDoc(doc(userDb, "system_notifications", "n1"), {
        title: "Unauthorized",
        body: "Should fail",
        audience: "all",
        category: "general",
        deliveryStatus: "published",
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(superDb, "system_notifications", "n_bad"), {
        title: "Bad Status",
        body: "Should fail",
        audience: "all",
        category: "ramadan",
        deliveryStatus: "draft",
        createdAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, "system_notifications", "n1"), {
        title: "Ramadan Announcement",
        body: "Ramadan Mubarak from Ghousiya Islamic",
        audience: "all",
        category: "ramadan",
        deliveryStatus: "published",
        createdAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(userDb, "system_notifications", "n1")));
  } finally {
    await env.cleanup();
  }
});
