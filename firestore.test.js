const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} = require("@firebase/rules-unit-testing");
const doc = (db, col, id) => db.collection(col).doc(id);
const collection = (db, col) => db.collection(col);
const getDoc = (ref) => ref.get();
const setDoc = (ref, data) => ref.set(data);
const updateDoc = (ref, data) => ref.update(data);
const deleteDoc = (ref) => ref.delete();
const getDocs = (q) => q.get();
const query = (colRef, ...constraints) => constraints.reduce((q, fn) => fn(q), colRef);
const where = (field, op, val) => (q) => q.where(field, op, val);
const serverTimestamp = () => new Date(Date.now() - 1000);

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

test("Unauthenticated users can browse public catalog but are blocked from writes and private data", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const superDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();
    await assertSucceeds(
      setDoc(doc(superDb, "areas", "area_pub"), {
        nameEn: "Public Area",
        nameUr: "پبلک ایریا",
        city: "Karachi",
        country: "Pakistan",
        latitude: 24.86,
        longitude: 67.0,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, "masjids", "m_pub"), {
        name: "Public Jamia",
        areaId: "area_pub",
        areaName: "Public Area",
        address: "Main Road Karachi",
        latitude: 24.86,
        longitude: 67.0,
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

    const db = env.unauthenticatedContext().firestore();
    // Public catalog read allowed
    await assertSucceeds(getDoc(doc(db, "masjids", "m_pub")));
    await assertSucceeds(getDoc(doc(db, "areas", "area_pub")));
    await assertSucceeds(getDoc(doc(db, "app_settings", "hijri_global")));
    await assertSucceeds(getDoc(doc(db, "app_settings", "notifications_global")));
    await assertSucceeds(getDocs(collection(db, "system_notifications")));

    // Private collections and admin internals stay strictly blocked
    await assertFails(getDoc(doc(db, "users", "u1")));
    await assertFails(getDoc(doc(db, "masjid_submissions", "sub1")));
    await assertFails(getDoc(doc(db, "timing_requests", "tr1")));
    await assertFails(getDoc(doc(db, "area_admins", "aa1")));
    await assertFails(getDoc(doc(db, "admin_invitations", "inv1")));
    await assertFails(getDoc(doc(db, "rate_limits", "rl1")));
    await assertFails(getDoc(doc(db, "audit_logs", "log1")));
    await assertFails(getDoc(doc(db, "app_settings", "quran_meta")));

    // Adding a masjid without login MUST fail
    await assertFails(
      setDoc(doc(db, "masjid_submissions", "sub_guest"), {
        userId: "guest",
        name: "Guest Masjid",
        areaId: "area_pub",
        areaName: "Public Area",
        address: "Street 1 Karachi",
        latitude: 24.86,
        longitude: 67.0,
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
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

    // Super Admin can edit and delete system_notifications, user profiles, submissions, and timing requests
    await assertSucceeds(
      updateDoc(doc(superDb, "system_notifications", "n1"), {
        title: "Ramadan Announcement (Updated)",
        body: "Updated body for Ghousiya Islamic",
      })
    );
    await assertSucceeds(deleteDoc(doc(superDb, "system_notifications", "n1")));

    // Super Admin can edit user profile fields (name, phone, area, language, status) and delete user record
    await assertSucceeds(
      updateDoc(doc(superDb, "users", "u1"), {
        displayName: "Bilal Ahmed",
        phone: "+923001234567",
        areaId: "area_1",
        areaName: "Model Town",
        language: "en",
        status: "active",
        updatedAt: serverTimestamp(),
      })
    );
    // Super Admin still cannot change user's immutable role
    await assertFails(updateDoc(doc(superDb, "users", "u1"), { role: "super_admin", updatedAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(doc(superDb, "users", "u1")));
  } finally {
    await env.cleanup();
  }
});

test("Super Admin can edit and delete masjid_submissions and timing_requests", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const superDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();
    const userDb = env
      .authenticatedContext("u1", { email: "u1@example.com", email_verified: true })
      .firestore();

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
    await assertSucceeds(
      setDoc(doc(userDb, "masjid_submissions", "sub1"), {
        userId: "u1",
        name: "Draft Masjid",
        areaId: "area_1",
        areaName: "Model Town",
        address: "Street 2 Model Town",
        latitude: 31.48,
        longitude: 74.32,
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
        fajr: "05:25",
        zuhr: "13:15",
        asr: "16:45",
        maghrib: "18:05",
        isha: "19:45",
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await assertSucceeds(
      updateDoc(doc(superDb, "masjid_submissions", "sub1"), {
        name: "Edited Masjid Name",
        address: "Updated Street 9 Model Town",
        fajr: "05:10",
        status: "approved",
        reviewNote: "Edited & approved",
        reviewedBy: "super1",
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(deleteDoc(doc(superDb, "masjid_submissions", "sub1")));

    await assertSucceeds(
      updateDoc(doc(superDb, "timing_requests", "tr1"), {
        fajr: "05:30",
        reviewNote: "Adjusted by Super Admin",
        reviewedBy: "super1",
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(deleteDoc(doc(superDb, "timing_requests", "tr1")));
  } finally {
    await env.cleanup();
  }
});

test("photoUrl and imageUrl validation on users, submissions, masjids, and notifications", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const superDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();
    const userDb = env
      .authenticatedContext("u1", { email: "u1@example.com", email_verified: true })
      .firestore();

    const tinyDataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/";

    // User profile accepts valid compressed data:image/* and https:// photoUrl, rejects javascript:/http: or >280KB
    await assertSucceeds(
      setDoc(doc(userDb, "users", "u1"), {
        userId: "u1",
        displayName: "Zaid",
        email: "u1@example.com",
        photoUrl: "https://example.com/avatar.jpg",
        language: "en",
        role: "user",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(userDb, "users", "u1"), {
        photoUrl: tinyDataUrl,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(userDb, "users", "u1"), {
        photoUrl: "http://insecure.example/avatar.jpg",
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(userDb, "users", "u1"), {
        photoUrl: "data:image/jpeg;base64," + "A".repeat(280010),
        updatedAt: serverTimestamp(),
      })
    );

    // Masjid submission accepts photoUrl; masjid accepts photoUrl
    await assertSucceeds(
      setDoc(doc(userDb, "masjid_submissions", "sub_pic"), {
        userId: "u1",
        name: "Masjid Bilal",
        areaId: "area_1",
        areaName: "Model Town",
        address: "Block C Model Town",
        latitude: 31.48,
        longitude: 74.32,
        photoUrl: tinyDataUrl,
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, "masjids", "m_pic"), {
        name: "Masjid Bilal",
        areaId: "area_1",
        areaName: "Model Town",
        address: "Block C Model Town",
        latitude: 31.48,
        longitude: 74.32,
        fajr: "05:15",
        zuhr: "13:15",
        asr: "16:45",
        maghrib: "18:05",
        isha: "19:45",
        photoUrl: tinyDataUrl,
        status: "approved",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // system_notifications accepts valid imageUrl and rejects bad scheme
    await assertSucceeds(
      setDoc(doc(superDb, "system_notifications", "n_pic"), {
        title: "Eid Announcement",
        body: "Eid Namaz timing at 7:30 AM",
        audience: "all",
        category: "general",
        imageUrl: tinyDataUrl,
        deliveryStatus: "published",
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(superDb, "system_notifications", "n_bad_pic"), {
        title: "Bad Image",
        body: "Should reject javascript scheme",
        audience: "all",
        category: "general",
        imageUrl: "javascript:alert(1)",
        deliveryStatus: "published",
        createdAt: serverTimestamp(),
      })
    );
  } finally {
    await env.cleanup();
  }
});

test("Suspended users are blocked from submitting masjids, timing requests, and community messages", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const superDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();
    const userDb = env
      .authenticatedContext("u_susp", { email: "susp@example.com", email_verified: true })
      .firestore();

    await assertSucceeds(
      setDoc(doc(userDb, "users", "u_susp"), {
        userId: "u_susp",
        displayName: "Suspended User",
        email: "susp@example.com",
        language: "en",
        role: "user",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, "communities", "comm1"), {
        name: "Ghousiya Official",
        adminUids: ["super1"],
        active: true,
        sortOrder: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, "community_groups", "grp1"), {
        communityId: "comm1",
        name: "General Chat",
        groupType: "chat",
        adminsOnly: false,
        adminUids: ["super1"],
        active: true,
        sortOrder: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Suspend the user
    await assertSucceeds(
      updateDoc(doc(superDb, "users", "u_susp"), {
        status: "suspended",
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(userDb, "masjid_submissions", "sub_susp"), {
        userId: "u_susp",
        name: "Blocked Masjid",
        areaId: "area_1",
        areaName: "Model Town",
        address: "Street 1 Lahore",
        latitude: 31.48,
        longitude: 74.32,
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(userDb, "timing_requests", "tr_susp"), {
        userId: "u_susp",
        masjidId: "m1",
        masjidName: "Jamia",
        areaId: "area_1",
        fajr: "05:15",
        zuhr: "13:15",
        asr: "16:45",
        maghrib: "18:05",
        isha: "19:45",
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(userDb, "community_messages", "msg_susp"), {
        communityId: "comm1",
        groupId: "grp1",
        senderUid: "u_susp",
        senderName: "Suspended User",
        senderRole: "member",
        text: "Should be blocked",
        deleted: false,
        pinned: false,
        createdAt: serverTimestamp(),
      })
    );
  } finally {
    await env.cleanup();
  }
});

test("Super Admin custom_pages CRUD, feature_controls public read, and active/suspended Super Admin enforcement", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const ownerDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();
    const anonDb = env.unauthenticatedContext().firestore();
    const userDb = env.authenticatedContext("u1", { email: "u1@example.com", email_verified: true }).firestore();

    // Seed delegated active Super Admin with role claim + active status
    await assertSucceeds(
      setDoc(doc(ownerDb, "admins", "sa2"), {
        userId: "sa2",
        email: "sa2@example.com",
        displayName: "Delegated Super Admin",
        role: "super_admin",
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    const sa2Db = env
      .authenticatedContext("sa2", { email: "sa2@example.com", email_verified: true, role: "super_admin" })
      .firestore();

    // Delegated Super Admin can manage app_settings/feature_controls
    await assertSucceeds(
      setDoc(doc(sa2Db, "app_settings", "feature_controls"), {
        enableMasjidDirectory: true,
        enableMasjidSubmission: false,
        enableTimingRequests: true,
        enableQuran: true,
        enableMasnoonDuas: true,
        enableQibla: true,
        enableTasbeeh: true,
        enableHijriCalendar: true,
        enableRamadanCalendar: true,
        enableCommunity: false,
        enableWebApkDownload: true,
        maintenanceMode: false,
        maintenanceMessageEn: "",
        maintenanceMessageUr: "",
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(anonDb, "app_settings", "feature_controls")));
    await assertFails(
      setDoc(doc(userDb, "app_settings", "feature_controls"), {
        enableQuran: false,
        updatedAt: serverTimestamp(),
      })
    );

    // Delegated Super Admin can create/update/delete custom_pages; invalid pageType/http actionUrl fails
    await assertSucceeds(
      setDoc(doc(sa2Db, "custom_pages", "wuzu_guide"), {
        titleEn: "Complete Wuzu Guide",
        titleUr: "مکمل وضو کا طریقہ",
        subtitleEn: "Step by step",
        contentEn: "Begin with Bismillah and wash hands three times.",
        pageType: "checklist",
        icon: "book",
        target: "all",
        showInQuickServices: true,
        requiresAdminControl: false,
        actionUrl: "https://example.com/wuzu",
        items: [{ titleEn: "Wash Hands", titleUr: "ہاتھ دھوئیں", bodyEn: "Three times" }],
        order: 1,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(sa2Db, "custom_pages", "draft_page"), {
        titleEn: "Hidden Draft",
        contentEn: "Internal preview",
        pageType: "info_page",
        icon: "star",
        target: "users",
        order: 2,
        active: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(anonDb, "custom_pages", "wuzu_guide")));
    await assertFails(getDoc(doc(anonDb, "custom_pages", "draft_page")));
    await assertFails(
      setDoc(doc(userDb, "custom_pages", "user_hack"), {
        titleEn: "Hack Page",
        contentEn: "Unauthorized",
        pageType: "info_page",
        icon: "star",
        target: "all",
        order: 1,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(sa2Db, "custom_pages", "bad_url"), {
        titleEn: "Bad Link",
        contentEn: "Insecure url",
        pageType: "external_link",
        icon: "link",
        target: "all",
        actionUrl: "http://insecure.example.com",
        order: 3,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Suspended delegated Super Admin immediately loses access despite token claim
    await assertSucceeds(
      updateDoc(doc(ownerDb, "admins", "sa2"), {
        status: "suspended",
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(sa2Db, "custom_pages", "wuzu_guide"), {
        titleEn: "Should Fail When Suspended",
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(sa2Db, "app_settings", "feature_controls"), {
        maintenanceMode: true,
        updatedAt: serverTimestamp(),
      })
    );
  } finally {
    await env.cleanup();
  }
});

test("Area Admin extra controls: canPublishAreaNotices, canManageAreaLibrary, and customControls", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const superDb = env
      .authenticatedContext("super1", { email: SUPER_EMAIL, email_verified: true })
      .firestore();

    await assertSucceeds(
      setDoc(doc(superDb, "area_admins", "aa_extra"), {
        userId: "aa_extra",
        email: "aa_extra@example.com",
        displayName: "Zeeshan",
        country: "Pakistan",
        city: "Karachi",
        areaId: "gulshan_e_iqbal_town",
        areaName: "Gulshan-e-Iqbal Town",
        status: "active",
        activated: true,
        superAdminApproved: true,
        ...DEFAULT_PERMS,
        canPublishAreaNotices: true,
        canManageAreaLibrary: false,
        canModerateCommunity: true,
        customControls: ["wuzu_guide"],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    const aaDb = env
      .authenticatedContext("aa_extra", { email: "aa_extra@example.com", email_verified: true })
      .firestore();

    // canPublishAreaNotices allows area notification strictly for own areaId
    await assertSucceeds(
      setDoc(doc(aaDb, "system_notifications", "n_area_ok"), {
        title: "Jummah Bayan",
        body: "Special bayan at 1:00 PM in Gulshan",
        audience: "area",
        category: "prayer",
        areaId: "gulshan_e_iqbal_town",
        areaName: "Gulshan-e-Iqbal Town",
        deliveryStatus: "published",
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(aaDb, "system_notifications", "n_area_other"), {
        title: "Other Area",
        body: "Should be blocked",
        audience: "area",
        category: "general",
        areaId: "saddar_town",
        areaName: "Saddar Town",
        deliveryStatus: "published",
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(aaDb, "system_notifications", "n_all_denied"), {
        title: "Global",
        body: "Should be blocked",
        audience: "all",
        category: "general",
        deliveryStatus: "published",
        createdAt: serverTimestamp(),
      })
    );

    // canManageAreaLibrary is initially false -> denied; after grant -> allowed create/update, delete stays Super Admin only
    await assertFails(
      setDoc(doc(aaDb, "islamic_library", "lib_1"), {
        category: "masnoon_duain",
        titleEn: "Safar Dua",
        driveUrl: "https://drive.google.com/file/d/abc123/view",
        fileType: "link",
        order: 1,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(superDb, "area_admins", "aa_extra"), {
        canManageAreaLibrary: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(aaDb, "islamic_library", "lib_1"), {
        category: "masnoon_duain",
        titleEn: "Safar Dua",
        driveUrl: "https://drive.google.com/file/d/abc123/view",
        fileType: "link",
        order: 1,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(aaDb, "islamic_library", "lib_1")));
  } finally {
    await env.cleanup();
  }
});

test("Super Admin and Area Admins can hold private 1-on-1 personal chats while outsiders and regular users are blocked", async () => {
  const env = await createEnv();
  try {
    await env.clearFirestore();
    const superDb = env
      .authenticatedContext("super_chat", { email: SUPER_EMAIL, email_verified: true })
      .firestore();
    const aa1Db = env
      .authenticatedContext("aa_chat_1", { email: "aa1@example.com", email_verified: true })
      .firestore();
    const aa2Db = env
      .authenticatedContext("aa_chat_2", { email: "aa2@example.com", email_verified: true })
      .firestore();
    const userDb = env
      .authenticatedContext("normal_user_1", { email: "u@example.com", email_verified: true })
      .firestore();

    await assertSucceeds(
      setDoc(doc(superDb, "area_admins", "aa_chat_1"), {
        userId: "aa_chat_1",
        email: "aa1@example.com",
        displayName: "Area Admin One",
        country: "Pakistan",
        city: "Karachi",
        areaId: "gulshan_e_iqbal_town",
        areaName: "Gulshan-e-Iqbal Town",
        status: "active",
        activated: true,
        superAdminApproved: true,
        ...DEFAULT_PERMS,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(superDb, "area_admins", "aa_chat_2"), {
        userId: "aa_chat_2",
        email: "aa2@example.com",
        displayName: "Area Admin Two",
        country: "Pakistan",
        city: "Karachi",
        areaId: "saddar_town",
        areaName: "Saddar Town",
        status: "active",
        activated: true,
        superAdminApproved: true,
        ...DEFAULT_PERMS,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Contacts readable by Super Admin & active Area Admins, blocked for regular users
    await assertSucceeds(
      setDoc(doc(superDb, "admin_chat_contacts", "super_chat"), {
        userId: "super_chat",
        displayName: "Super Admin",
        email: SUPER_EMAIL,
        role: "super_admin",
        active: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(aa1Db, "admin_chat_contacts", "aa_chat_1"), {
        userId: "aa_chat_1",
        displayName: "Area Admin One",
        email: "aa1@example.com",
        role: "area_admin",
        areaId: "gulshan_e_iqbal_town",
        areaName: "Gulshan-e-Iqbal Town",
        active: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDocs(collection(aa1Db, "admin_chat_contacts")));
    await assertFails(getDocs(collection(userDb, "admin_chat_contacts")));

    // Thread between super_chat and aa_chat_1
    const threadId = "aa_chat_1__super_chat";
    await assertSucceeds(
      setDoc(doc(aa1Db, "admin_direct_threads", threadId), {
        participantUids: ["aa_chat_1", "super_chat"],
        participantNames: { aa_chat_1: "Area Admin One", super_chat: "Super Admin" },
        participantRoles: { aa_chat_1: "area_admin", super_chat: "super_admin" },
        participantAreas: { aa_chat_1: "Gulshan-e-Iqbal Town", super_chat: "Super Admin" },
        lastMessageText: null,
        lastMessageSenderUid: null,
        lastMessageSenderName: null,
        lastMessageAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Both participants can query their own threads and read/send messages in the thread
    await assertSucceeds(
      getDocs(query(collection(superDb, "admin_direct_threads"), where("participantUids", "array-contains", "super_chat")))
    );
    const msgRefAa1 = aa1Db.collection("admin_direct_threads").doc(threadId).collection("messages").doc("m1");
    await assertSucceeds(
      setDoc(msgRefAa1, {
        threadId,
        senderUid: "aa_chat_1",
        senderName: "Area Admin One",
        senderRole: "area_admin",
        text: "Assalamu Alaikum Super Admin",
        deleted: false,
        createdAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(superDb.collection("admin_direct_threads").doc(threadId).collection("messages").doc("m2"), {
        threadId,
        senderUid: "super_chat",
        senderName: "Super Admin",
        senderRole: "super_admin",
        text: "Wa Alaikum Assalam!",
        deleted: false,
        createdAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDocs(superDb.collection("admin_direct_threads").doc(threadId).collection("messages")));
    await assertSucceeds(getDocs(aa1Db.collection("admin_direct_threads").doc(threadId).collection("messages")));

    // Role spoofing is rejected
    await assertFails(
      setDoc(aa1Db.collection("admin_direct_threads").doc(threadId).collection("messages").doc("m_spoof"), {
        threadId,
        senderUid: "aa_chat_1",
        senderName: "Fake Super",
        senderRole: "super_admin",
        text: "Spoof",
        deleted: false,
        createdAt: serverTimestamp(),
      })
    );

    // Non-participant Area Admin (aa_chat_2) & regular user cannot read or write to this thread
    await assertFails(getDoc(doc(aa2Db, "admin_direct_threads", threadId)));
    await assertFails(getDocs(aa2Db.collection("admin_direct_threads").doc(threadId).collection("messages")));
    await assertFails(
      setDoc(aa2Db.collection("admin_direct_threads").doc(threadId).collection("messages").doc("m_hack"), {
        threadId,
        senderUid: "aa_chat_2",
        senderName: "Outsider",
        senderRole: "area_admin",
        text: "Snooping",
        deleted: false,
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(userDb, "admin_direct_threads", threadId)));
    await assertFails(getDocs(userDb.collection("admin_direct_threads").doc(threadId).collection("messages")));

    // Sender can soft-delete their own message
    await assertSucceeds(updateDoc(msgRefAa1, { deleted: true }));
  } finally {
    await env.cleanup();
  }
});


