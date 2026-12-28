"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendSuperAdminResetLink = exports.deleteSuperAdmin = exports.updateSuperAdminStatus = exports.createOrPromoteSuperAdmin = exports.publishSystemNotification = exports.setUserAccountStatus = exports.getAreaActivityHistory = exports.getAreaReports = exports.updateAssignedAreaInfo = exports.saveAreaRamadanCalendar = exports.reviewTimingRequest = exports.updateMasjidDetails = exports.reviewMasjidSubmission = exports.deleteAreaAdminAccount = exports.updateAreaAdminAccess = exports.reportFailedLogin = exports.requestSecurePasswordReset = exports.sendAreaAdminRecoveryLink = exports.recordAreaAdminLogin = exports.verifySuperAdminSession = exports.approveOrRejectAreaAdmin = exports.activateAreaAdminAccount = exports.getInvitationPreview = exports.resendAreaAdminInvitation = exports.createAreaAdminAccount = void 0;
const admin = __importStar(require("firebase-admin"));
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
const email_1 = require("./email");
const security_1 = require("./security");
admin.initializeApp();
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ||
    "ai-studio-android-ghousiya-aca9c3a3-7865-4f1a-9487-487f7dcd47ec";
const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || "ghousiyaonlineofficial@gmail.com").toLowerCase();
const SUPER_ADMIN_APP_URL = (process.env.SUPER_ADMIN_APP_URL || "https://gen-lang-client-0636850362.web.app").replace(/\/+$/, "");
const AREA_ADMIN_APP_URL = (process.env.AREA_ADMIN_APP_URL || "https://ghousiya-area-admin-786.web.app").replace(/\/+$/, "");
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || SUPER_ADMIN_EMAIL;
const db = (0, firestore_1.getFirestore)(DATABASE_ID);
const PREDEFINED_KARACHI_TOWN_IDS = new Set([
    "gulberg_town", "liaquatabad_town", "nazimabad_town",
    "gulshan_e_iqbal_town", "jamshed_town", "sohrab_goth_town", "safoora_town", "jinnah_town",
    "saddar_town", "lyari_town",
    "orangi_town", "mominabad_town", "manghopir_town",
    "korangi_town", "landhi_town", "shah_faisal_town", "model_colony_town",
    "malir_town", "gadap_town", "ibrahim_hyderi_town",
    "keamari_town", "baldia_town", "site_town",
]);
function sanitizePhotoUrl(raw) {
    if (typeof raw !== "string")
        return null;
    const val = raw.trim();
    if (!val || val.length > 280000)
        return null;
    if (val.startsWith("https://") || val.startsWith("data:image/")) {
        return val;
    }
    return null;
}
async function enforceRateLimit(bucketKey, maxRequests, windowSeconds) {
    const ref = db.collection("rate_limits").doc(bucketKey.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120));
    const nowMs = Date.now();
    await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) {
            tx.set(ref, { count: 1, resetAtMs: nowMs + windowSeconds * 1000 });
            return;
        }
        const data = snap.data();
        if (nowMs >= Number(data.resetAtMs || 0)) {
            tx.set(ref, { count: 1, resetAtMs: nowMs + windowSeconds * 1000 });
            return;
        }
        const next = Number(data.count || 0) + 1;
        if (next > maxRequests) {
            throw new https_1.HttpsError("resource-exhausted", "Too many requests. Please wait and try again.");
        }
        tx.update(ref, { count: next });
    });
}
async function isActiveDelegatedSuperAdmin(uid) {
    const adminDoc = await db.collection("admins").doc(uid).get();
    if (!adminDoc.exists)
        return false;
    const st = adminDoc.data()?.status;
    return !st || st === "active";
}
async function requireSuperAdmin(request) {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const email = (request.auth.token.email || "").toLowerCase();
    const emailVerified = request.auth.token.email_verified === true;
    if (email === SUPER_ADMIN_EMAIL && emailVerified) {
        return { uid: request.auth.uid, email };
    }
    if (request.auth.token.role === "super_admin" && (await isActiveDelegatedSuperAdmin(request.auth.uid))) {
        return { uid: request.auth.uid, email };
    }
    throw new https_1.HttpsError("permission-denied", "Super Admin authority is required.");
}
async function requireActiveAreaAdminPermission(request, areaId, permission) {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const email = (request.auth.token.email || "").toLowerCase();
    const isSuper = (email === SUPER_ADMIN_EMAIL && request.auth.token.email_verified === true) ||
        (request.auth.token.role === "super_admin" && (await isActiveDelegatedSuperAdmin(request.auth.uid)));
    if (isSuper) {
        return { uid: request.auth.uid, email, isSuper: true };
    }
    const snap = await db.collection("area_admins").doc(request.auth.uid).get();
    const aa = snap.data();
    if (!aa || aa.status !== "active" || aa.activated !== true || aa.superAdminApproved !== true) {
        throw new https_1.HttpsError("permission-denied", "Approved, activated, and active Area Admin account required.");
    }
    if (aa.areaId !== areaId) {
        throw new https_1.HttpsError("permission-denied", "Access denied outside your assigned area.");
    }
    if (aa[permission] !== true) {
        throw new https_1.HttpsError("permission-denied", `Missing required permission: ${permission}.`);
    }
    return { uid: request.auth.uid, email, isSuper: false };
}
async function writeAuditLog(params) {
    await db.collection("audit_logs").add({
        actorUid: params.actorUid,
        actorRole: params.actorRole,
        actorEmail: params.actorEmail || null,
        action: params.action,
        targetCollection: params.targetCollection,
        targetId: params.targetId,
        areaId: params.areaId || null,
        summary: params.summary.slice(0, 500),
        previousValues: (0, security_1.sanitizeAuditMap)(params.previousValues),
        newValues: (0, security_1.sanitizeAuditMap)(params.newValues),
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    });
}
async function issueSingleUseInvitation(params) {
    // Revoke any previous pending invitations for this user so only the latest link works
    const oldInvites = await db
        .collection("admin_invitations")
        .where("userId", "==", params.userId)
        .where("status", "==", "pending")
        .get();
    const batch = db.batch();
    oldInvites.forEach((docSnap) => {
        batch.update(docSnap.ref, { status: "revoked", used: true, updatedAt: firestore_1.FieldValue.serverTimestamp() });
    });
    const { rawToken, tokenHash } = (0, security_1.generateInviteToken)();
    const expiresAt = firestore_1.Timestamp.fromMillis(Date.now() + security_1.INVITATION_TTL_HOURS * 3600 * 1000);
    const inviteRef = db.collection("admin_invitations").doc();
    batch.set(inviteRef, {
        userId: params.userId,
        email: params.email,
        displayName: params.displayName,
        country: params.country,
        city: params.city,
        areaId: params.areaId,
        areaName: params.areaName,
        ...params.permissions,
        tokenHash, // SHA-256 hash ONLY; raw token is never persisted anywhere
        used: false,
        status: "pending",
        expiresAt,
        createdBy: params.createdBy,
        createdAt: firestore_1.FieldValue.serverTimestamp(),
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    await batch.commit();
    const activationLink = `${AREA_ADMIN_APP_URL}/?activate=${encodeURIComponent(rawToken)}&invite=${encodeURIComponent(inviteRef.id)}`;
    const emailContent = (0, security_1.buildInvitationEmail)({
        adminName: params.displayName,
        email: params.email,
        country: params.country,
        city: params.city,
        areaName: params.areaName,
        permissions: params.permissions,
        activationLink,
        loginUrl: AREA_ADMIN_APP_URL,
        supportEmail: SUPPORT_EMAIL,
        expiresInHours: security_1.INVITATION_TTL_HOURS,
    });
    const sendRes = await (0, email_1.sendMailViaSmtp)({
        to: params.email,
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html,
    });
    return {
        inviteId: inviteRef.id,
        expiresAtIso: expiresAt.toDate().toISOString(),
        emailSent: sendRes.sent,
        emailError: sendRes.reason,
        activationLink,
    };
}
/**
 * 1. Super Admin ONLY: Create an Area Admin account + send single-use expiring email invitation.
 *    Account stays disabled & unactivated until password setup completes via the secure link.
 */
exports.createAreaAdminAccount = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    await enforceRateLimit(`create_admin_${actor.uid}`, 20, 600);
    const data = (request.data ?? {});
    const email = String(data.email ?? "").trim().toLowerCase();
    const displayName = String(data.displayName ?? "").trim();
    const country = String(data.country ?? "").trim();
    const city = String(data.city ?? "").trim();
    const areaId = String(data.areaId ?? "").trim();
    const areaName = String(data.areaName ?? "").trim();
    const activationDate = data.activationDate ? String(data.activationDate).trim().slice(0, 40) : null;
    const permissions = (0, security_1.normalizePermissions)(data);
    const customControls = (0, security_1.normalizeCustomControls)(data.customControls);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
        throw new https_1.HttpsError("invalid-argument", "A valid email address is required.");
    }
    if (!displayName || displayName.length > 80) {
        throw new https_1.HttpsError("invalid-argument", "Display name must be 1–80 characters.");
    }
    if (!country || !city || !areaName || !(0, security_1.isValidSlug)(areaId)) {
        throw new https_1.HttpsError("invalid-argument", "Valid country, city, areaId, and areaName are required.");
    }
    let userRecord;
    try {
        userRecord = await admin.auth().getUserByEmail(email);
    }
    catch {
        userRecord = await admin.auth().createUser({
            email,
            displayName,
            emailVerified: false,
            disabled: true, // Blocked until single-use invitation activation sets permanent password
        });
    }
    await admin.auth().setCustomUserClaims(userRecord.uid, {
        role: "area_admin_pending",
        areaId,
    });
    const invite = await issueSingleUseInvitation({
        userId: userRecord.uid,
        email,
        displayName,
        country,
        city,
        areaId,
        areaName,
        permissions,
        createdBy: actor.uid,
    });
    const initialStatus = invite.emailSent ? "awaiting_activation" : "invitation_pending";
    const now = firestore_1.FieldValue.serverTimestamp();
    const requireApprovalFirst = data.superAdminApproved !== true;
    const superAdminApproved = !requireApprovalFirst;
    await db.collection("area_admins").doc(userRecord.uid).set({
        userId: userRecord.uid,
        email,
        displayName,
        country,
        city,
        areaId,
        areaName,
        status: initialStatus,
        activated: false,
        superAdminApproved,
        approvedBy: superAdminApproved ? actor.email : null,
        approvedAt: superAdminApproved ? now : null,
        activationDate,
        ...permissions,
        customControls,
        invitedBy: actor.uid,
        activatedBy: null,
        activatedAt: null,
        lastLoginAt: null,
        invitationId: invite.inviteId,
        invitationStatus: invite.emailSent ? "sent" : "email_failed",
        createdAt: now,
        updatedAt: now,
    });
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "CREATE_AREA_ADMIN",
        targetCollection: "area_admins",
        targetId: userRecord.uid,
        areaId,
        summary: `Created Area Admin ${email} for ${areaName}, ${city}, ${country} (emailSent=${invite.emailSent})`,
        previousValues: null,
        newValues: {
            email,
            displayName,
            country,
            city,
            areaId,
            areaName,
            status: initialStatus,
            activationDate,
            ...permissions,
            customControls,
        },
    });
    return {
        uid: userRecord.uid,
        inviteId: invite.inviteId,
        status: initialStatus,
        emailSent: invite.emailSent,
        emailError: invite.emailError || null,
        expiresAt: invite.expiresAtIso,
        activationLink: invite.activationLink,
    };
});
/**
 * 2. Super Admin ONLY: Resend a fresh single-use expiring invitation link to an Area Admin.
 */
exports.resendAreaAdminInvitation = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    await enforceRateLimit(`resend_invite_${actor.uid}`, 15, 600);
    const data = (request.data ?? {});
    const targetUid = String(data.uid ?? "").trim();
    if (!(0, security_1.isValidSlug)(targetUid)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid target UID.");
    }
    const ref = db.collection("area_admins").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Area Admin account not found.");
    }
    const aa = snap.data();
    if (aa.status === "suspended" || aa.status === "revoked") {
        throw new https_1.HttpsError("failed-precondition", "Cannot invite a suspended or revoked account.");
    }
    const permissions = (0, security_1.normalizePermissions)(aa);
    const invite = await issueSingleUseInvitation({
        userId: targetUid,
        email: aa.email,
        displayName: aa.displayName,
        country: aa.country,
        city: aa.city,
        areaId: aa.areaId,
        areaName: aa.areaName,
        permissions,
        createdBy: actor.uid,
    });
    const nextStatus = aa.activated ? aa.status : invite.emailSent ? "awaiting_activation" : "invitation_pending";
    await ref.update({
        status: nextStatus,
        invitationId: invite.inviteId,
        invitationStatus: invite.emailSent ? "sent" : "email_failed",
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "RESEND_AREA_ADMIN_INVITATION",
        targetCollection: "area_admins",
        targetId: targetUid,
        areaId: aa.areaId,
        summary: `Resent invitation to ${aa.email} (emailSent=${invite.emailSent})`,
        previousValues: { invitationId: aa.invitationId, status: aa.status },
        newValues: { invitationId: invite.inviteId, status: nextStatus, emailSent: invite.emailSent },
    });
    return {
        inviteId: invite.inviteId,
        emailSent: invite.emailSent,
        emailError: invite.emailError || null,
        expiresAt: invite.expiresAtIso,
        activationLink: invite.activationLink,
    };
});
/**
 * 3. Public (token-verified & rate-limited): Preview non-secret invitation details for password setup page.
 */
exports.getInvitationPreview = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const inviteId = String(data.inviteId ?? "").trim();
    const rawToken = String(data.token ?? "").trim();
    await enforceRateLimit(`invite_preview_${inviteId || "anon"}`, 20, 300);
    if (!(0, security_1.isValidSlug)(inviteId) || rawToken.length < 20) {
        throw new https_1.HttpsError("invalid-argument", "Invalid invitation link.");
    }
    const snap = await db.collection("admin_invitations").doc(inviteId).get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Invitation not found or invalid.");
    }
    const inv = snap.data();
    if (!(0, security_1.timingSafeHashMatch)(rawToken, String(inv.tokenHash || ""))) {
        throw new https_1.HttpsError("permission-denied", "Invalid or corrupted invitation token.");
    }
    if (inv.used === true || inv.status !== "pending") {
        throw new https_1.HttpsError("failed-precondition", "This invitation link has already been used or revoked.");
    }
    const expiresMs = inv.expiresAt?.toMillis ? inv.expiresAt.toMillis() : 0;
    if (Date.now() > expiresMs) {
        throw new https_1.HttpsError("deadline-exceeded", "This invitation link has expired. Ask Super Admin to resend.");
    }
    const permissions = (0, security_1.normalizePermissions)(inv);
    return {
        displayName: inv.displayName,
        email: inv.email,
        country: inv.country,
        city: inv.city,
        areaName: inv.areaName,
        grantedPermissions: (0, security_1.extractEnabledPermissionLabels)(permissions),
        expiresAt: new Date(expiresMs).toISOString(),
    };
});
/**
 * 4. Public (single-use token-verified & rate-limited): Set permanent password and activate Area Admin.
 *    Never stores or logs passwords or raw tokens anywhere.
 */
exports.activateAreaAdminAccount = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const inviteId = String(data.inviteId ?? "").trim();
    const rawToken = String(data.token ?? "").trim();
    const newPassword = data.password;
    await enforceRateLimit(`activate_${inviteId || "anon"}`, 10, 600);
    if (!(0, security_1.isValidSlug)(inviteId) || rawToken.length < 20) {
        throw new https_1.HttpsError("invalid-argument", "Invalid invitation link.");
    }
    const pwCheck = (0, security_1.validateStrongPassword)(newPassword);
    if (!pwCheck.ok) {
        throw new https_1.HttpsError("invalid-argument", pwCheck.reason || "Weak password.");
    }
    const invRef = db.collection("admin_invitations").doc(inviteId);
    let targetUserId = "";
    let targetEmail = "";
    let targetAreaId = "";
    let targetAreaName = "";
    // Atomic transaction claims the single-use invitation strictly once
    await db.runTransaction(async (tx) => {
        const invSnap = await tx.get(invRef);
        if (!invSnap.exists) {
            throw new https_1.HttpsError("not-found", "Invitation not found.");
        }
        const inv = invSnap.data();
        if (!(0, security_1.timingSafeHashMatch)(rawToken, String(inv.tokenHash || ""))) {
            throw new https_1.HttpsError("permission-denied", "Invalid invitation token.");
        }
        if (inv.used === true || inv.status !== "pending") {
            throw new https_1.HttpsError("failed-precondition", "This invitation has already been used or revoked.");
        }
        const expiresMs = inv.expiresAt?.toMillis ? inv.expiresAt.toMillis() : 0;
        if (Date.now() > expiresMs) {
            tx.update(invRef, { status: "expired", updatedAt: firestore_1.FieldValue.serverTimestamp() });
            throw new https_1.HttpsError("deadline-exceeded", "This invitation has expired.");
        }
        const aaRef = db.collection("area_admins").doc(inv.userId);
        const aaSnap = await tx.get(aaRef);
        if (!aaSnap.exists) {
            throw new https_1.HttpsError("not-found", "Area Admin record no longer exists.");
        }
        const aa = aaSnap.data();
        if (aa.status === "suspended" || aa.status === "revoked" || aa.status === "rejected") {
            throw new https_1.HttpsError("permission-denied", "This account has been rejected, suspended, or revoked.");
        }
        targetUserId = inv.userId;
        targetEmail = aa.email;
        targetAreaId = aa.areaId;
        targetAreaName = aa.areaName;
        const approvedAlready = aa.superAdminApproved === true;
        const nextStatus = approvedAlready ? "active" : "pending_approval";
        tx.update(invRef, {
            used: true,
            status: "accepted",
            acceptedAt: firestore_1.FieldValue.serverTimestamp(),
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        tx.update(aaRef, {
            status: nextStatus,
            activated: true,
            activatedBy: targetEmail,
            activatedAt: firestore_1.FieldValue.serverTimestamp(),
            invitationStatus: "accepted",
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
    });
    const refreshed = (await db.collection("area_admins").doc(targetUserId).get()).data();
    const canLoginNow = refreshed.superAdminApproved === true && refreshed.status === "active";
    // Set permanent password, verify email ownership; unlock Auth ONLY if already approved by Super Admin
    await admin.auth().updateUser(targetUserId, {
        password: String(newPassword),
        emailVerified: true,
        disabled: !canLoginNow,
    });
    await admin.auth().setCustomUserClaims(targetUserId, {
        role: canLoginNow ? "area_admin" : "area_admin_pending_approval",
        areaId: targetAreaId,
    });
    await writeAuditLog({
        actorUid: targetUserId,
        actorRole: "area_admin",
        actorEmail: targetEmail,
        action: "ACTIVATE_AREA_ADMIN",
        targetCollection: "area_admins",
        targetId: targetUserId,
        areaId: targetAreaId,
        summary: canLoginNow
            ? `Area Admin ${targetEmail} completed password setup and activated account for ${targetAreaName}`
            : `Area Admin ${targetEmail} completed password setup; awaiting Super Admin approval`,
        previousValues: { activated: false, invitationStatus: "sent" },
        newValues: { status: refreshed.status, activated: true, superAdminApproved: refreshed.superAdminApproved },
    });
    return { ok: true, email: targetEmail, awaitingApproval: !canLoginNow };
});
/**
 * 5. Super Admin ONLY: Approve or Reject an Area Admin account.
 */
exports.approveOrRejectAreaAdmin = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    const data = (request.data ?? {});
    const targetUid = String(data.uid ?? "").trim();
    const decision = String(data.decision ?? "");
    if (!(0, security_1.isValidSlug)(targetUid) || !["approved", "rejected"].includes(decision)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid target UID or decision.");
    }
    const ref = db.collection("area_admins").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists)
        throw new https_1.HttpsError("not-found", "Area Admin not found.");
    const prev = snap.data();
    const isApproved = decision === "approved";
    const nextStatus = isApproved
        ? prev.activated === true
            ? "active"
            : prev.invitationStatus === "sent"
                ? "awaiting_activation"
                : "invitation_pending"
        : "rejected";
    await ref.update({
        superAdminApproved: isApproved,
        approvedBy: actor.email,
        approvedAt: firestore_1.FieldValue.serverTimestamp(),
        status: nextStatus,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    const canSignIn = isApproved && prev.activated === true;
    await admin.auth().updateUser(targetUid, { disabled: !canSignIn });
    if (!canSignIn) {
        await admin.auth().revokeRefreshTokens(targetUid);
    }
    await admin.auth().setCustomUserClaims(targetUid, {
        role: canSignIn ? "area_admin" : "disabled",
        areaId: prev.areaId,
    });
    if (!isApproved) {
        const invites = await db.collection("admin_invitations").where("userId", "==", targetUid).where("status", "==", "pending").get();
        const batch = db.batch();
        invites.forEach((d) => batch.update(d.ref, { status: "revoked", used: true, updatedAt: firestore_1.FieldValue.serverTimestamp() }));
        await batch.commit();
    }
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: isApproved ? "APPROVE_AREA_ADMIN" : "REJECT_AREA_ADMIN",
        targetCollection: "area_admins",
        targetId: targetUid,
        areaId: prev.areaId,
        summary: `${decision.toUpperCase()} Area Admin ${prev.email}`,
        previousValues: { status: prev.status, superAdminApproved: prev.superAdminApproved },
        newValues: { status: nextStatus, superAdminApproved: isApproved },
    });
    return { ok: true, status: nextStatus };
});
/**
 * 5b. Super Admin login verification & audit logger (rate-limited).
 */
exports.verifySuperAdminSession = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    await enforceRateLimit(`super_login_${actor.uid}`, 30, 600);
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "SUPER_ADMIN_LOGIN",
        targetCollection: "admins",
        targetId: actor.uid,
        summary: `Super Admin ${actor.email} signed in with verified credentials`,
    });
    return { ok: true, email: actor.email, role: "super_admin" };
});
/**
 * 5c. Authenticated Area Admin: Verify approved+activated+active status & record login audit.
 */
exports.recordAreaAdminLogin = (0, https_1.onCall)(async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError("unauthenticated", "Sign-in required.");
    await enforceRateLimit(`aa_login_${request.auth.uid}`, 30, 600);
    const ref = db.collection("area_admins").doc(request.auth.uid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("permission-denied", "No Area Admin assignment found.");
    }
    const aa = snap.data();
    if (aa.status !== "active" || aa.activated !== true || aa.superAdminApproved !== true) {
        throw new https_1.HttpsError("permission-denied", `Access denied (status: ${aa.status}, approved: ${aa.superAdminApproved === true}).`);
    }
    await ref.update({ lastLoginAt: firestore_1.FieldValue.serverTimestamp() });
    await writeAuditLog({
        actorUid: request.auth.uid,
        actorRole: "area_admin",
        actorEmail: aa.email,
        action: "AREA_ADMIN_LOGIN",
        targetCollection: "area_admins",
        targetId: request.auth.uid,
        areaId: aa.areaId,
        summary: `Area Admin ${aa.email} logged in for ${aa.areaName}`,
    });
    return { ok: true, areaId: aa.areaId, status: aa.status };
});
/**
 * 5d. Super Admin ONLY: Initiate secure password recovery for an Area Admin & revoke active sessions.
 */
exports.sendAreaAdminRecoveryLink = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    const data = (request.data ?? {});
    const targetUid = String(data.uid ?? "").trim();
    if (!(0, security_1.isValidSlug)(targetUid))
        throw new https_1.HttpsError("invalid-argument", "Invalid target UID.");
    const snap = await db.collection("area_admins").doc(targetUid).get();
    if (!snap.exists)
        throw new https_1.HttpsError("not-found", "Area Admin not found.");
    const aa = snap.data();
    await admin.auth().revokeRefreshTokens(targetUid);
    const resetLink = await admin.auth().generatePasswordResetLink(aa.email, { url: AREA_ADMIN_APP_URL });
    const emailContent = (0, security_1.buildPasswordResetEmail)({
        panelTitle: "Area Admin Panel",
        email: aa.email,
        resetLink,
        supportEmail: SUPPORT_EMAIL,
    });
    const sendRes = await (0, email_1.sendMailViaSmtp)({ to: aa.email, subject: emailContent.subject, text: emailContent.text, html: emailContent.html });
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "ADMIN_RECOVERY_INITIATED",
        targetCollection: "area_admins",
        targetId: targetUid,
        areaId: aa.areaId,
        summary: `Initiated password recovery and revoked sessions for ${aa.email} (emailSent=${sendRes.sent})`,
    });
    return { ok: true, emailSent: sendRes.sent, resetLink: sendRes.sent ? null : resetLink };
});
/**
 * 5e. Public (rate-limited, non-enumerating): Forgot-password handler for both admin panels.
 */
exports.requestSecurePasswordReset = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const email = String(data.email ?? "").trim().toLowerCase();
    const panel = data.panel === "super_admin" ? "super_admin" : "area_admin";
    await enforceRateLimit(`pw_reset_${email || "anon"}`, 5, 600);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: true, useClientReset: false };
    }
    let resetSent = false;
    try {
        const user = await admin.auth().getUserByEmail(email);
        const resetLink = await admin.auth().generatePasswordResetLink(email, {
            url: panel === "super_admin" ? SUPER_ADMIN_APP_URL : AREA_ADMIN_APP_URL,
        });
        const emailContent = (0, security_1.buildPasswordResetEmail)({
            panelTitle: panel === "super_admin" ? "Super Admin Panel" : "Area Admin Panel",
            email,
            resetLink,
            supportEmail: SUPPORT_EMAIL,
        });
        const sendRes = await (0, email_1.sendMailViaSmtp)({ to: email, subject: emailContent.subject, text: emailContent.text, html: emailContent.html });
        resetSent = sendRes.sent;
        await writeAuditLog({
            actorUid: user.uid,
            actorRole: "system",
            actorEmail: email,
            action: "PASSWORD_RESET_REQUESTED",
            targetCollection: panel === "super_admin" ? "admins" : "area_admins",
            targetId: user.uid,
            summary: `Password reset requested for ${panel} (smtpSent=${sendRes.sent})`,
        });
    }
    catch {
        // Always return identical success payload to prevent account enumeration
    }
    return { ok: true, useClientReset: !resetSent };
});
/**
 * 5f. Public (rate-limited): Record sanitized failed authentication event (never accepts passwords!).
 */
exports.reportFailedLogin = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const email = String(data.email ?? "").trim().toLowerCase().slice(0, 160);
    const panel = data.panel === "super_admin" ? "super_admin" : "area_admin";
    await enforceRateLimit(`failed_login_${email || "anon"}`, 15, 600);
    await writeAuditLog({
        actorUid: "unauthenticated",
        actorRole: "system",
        actorEmail: email || undefined,
        action: "AUTH_LOGIN_FAILED",
        targetCollection: panel === "super_admin" ? "admins" : "area_admins",
        targetId: panel,
        summary: `Failed sign-in attempt on ${panel} panel`,
    });
    return { ok: true };
});
/**
 * 6. Super Admin ONLY: Edit Area Admin info, area assignment, status, and all 7 individual permissions.
 *    Immediately disables Auth & revokes refresh tokens when suspended or revoked.
 */
exports.updateAreaAdminAccess = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    const data = (request.data ?? {});
    const targetUid = String(data.uid ?? "").trim();
    if (!(0, security_1.isValidSlug)(targetUid)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid target UID.");
    }
    const docRef = db.collection("area_admins").doc(targetUid);
    const existing = await docRef.get();
    if (!existing.exists) {
        throw new https_1.HttpsError("not-found", "Area Admin record not found.");
    }
    const prev = existing.data();
    const status = String(data.status ?? prev.status);
    if (!security_1.ADMIN_STATUSES.includes(status)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid status value.");
    }
    const displayName = String(data.displayName ?? prev.displayName).trim().slice(0, 80);
    const country = String(data.country ?? prev.country).trim().slice(0, 100);
    const city = String(data.city ?? prev.city).trim().slice(0, 100);
    const areaId = String(data.areaId ?? prev.areaId).trim();
    const areaName = String(data.areaName ?? prev.areaName).trim().slice(0, 120);
    const activationDate = data.activationDate !== undefined
        ? data.activationDate
            ? String(data.activationDate).trim().slice(0, 40)
            : null
        : prev.activationDate ?? null;
    if (!(0, security_1.isValidSlug)(areaId)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid areaId.");
    }
    const prevPerms = (0, security_1.normalizePermissions)(prev);
    const newPerms = { ...prevPerms };
    for (const key of security_1.PERMISSION_KEYS) {
        if (typeof data[key] === "boolean") {
            newPerms[key] = data[key];
        }
    }
    const prevCustomControls = (0, security_1.normalizeCustomControls)(prev.customControls);
    const nextCustomControls = Array.isArray(data.customControls)
        ? (0, security_1.normalizeCustomControls)(data.customControls)
        : prevCustomControls;
    await docRef.update({
        displayName,
        country,
        city,
        areaId,
        areaName,
        status,
        activationDate,
        ...newPerms,
        customControls: nextCustomControls,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    const shouldDisableAuth = status === "suspended" ||
        status === "revoked" ||
        status === "rejected" ||
        status === "pending_approval" ||
        prev.activated !== true ||
        prev.superAdminApproved !== true;
    await admin.auth().updateUser(targetUid, { disabled: shouldDisableAuth });
    if (status === "suspended" || status === "revoked" || status === "rejected") {
        await admin.auth().revokeRefreshTokens(targetUid);
    }
    await admin.auth().setCustomUserClaims(targetUid, {
        role: status === "active" && prev.activated === true && prev.superAdminApproved === true
            ? "area_admin"
            : "disabled",
        areaId,
    });
    const action = status === "suspended" && prev.status !== "suspended"
        ? "SUSPEND_AREA_ADMIN"
        : status === "revoked" && prev.status !== "revoked"
            ? "REVOKE_AREA_ADMIN"
            : status === "rejected" && prev.status !== "rejected"
                ? "REJECT_AREA_ADMIN"
                : "UPDATE_AREA_ADMIN_ACCESS";
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action,
        targetCollection: "area_admins",
        targetId: targetUid,
        areaId,
        summary: `Updated ${prev.email}: status ${prev.status} -> ${status}, area ${prev.areaId} -> ${areaId}`,
        previousValues: {
            status: prev.status,
            country: prev.country,
            city: prev.city,
            areaId: prev.areaId,
            areaName: prev.areaName,
            ...prevPerms,
            customControls: prevCustomControls,
        },
        newValues: {
            status,
            country,
            city,
            areaId,
            areaName,
            ...newPerms,
            customControls: nextCustomControls,
        },
    });
    return { ok: true };
});
/**
 * 7. Super Admin ONLY: Permanently delete an Area Admin account, revoke tokens & open invitations.
 */
exports.deleteAreaAdminAccount = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    const data = (request.data ?? {});
    const targetUid = String(data.uid ?? "").trim();
    if (!(0, security_1.isValidSlug)(targetUid)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid target UID.");
    }
    const ref = db.collection("area_admins").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Area Admin account not found.");
    }
    const prev = snap.data();
    try {
        await admin.auth().revokeRefreshTokens(targetUid);
        await admin.auth().deleteUser(targetUid);
    }
    catch {
        // User might already be removed from Firebase Auth
    }
    const openInvites = await db.collection("admin_invitations").where("userId", "==", targetUid).get();
    const batch = db.batch();
    openInvites.forEach((d) => batch.update(d.ref, { status: "revoked", used: true, updatedAt: firestore_1.FieldValue.serverTimestamp() }));
    batch.delete(ref);
    await batch.commit();
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "DELETE_AREA_ADMIN",
        targetCollection: "area_admins",
        targetId: targetUid,
        areaId: prev.areaId,
        summary: `Deleted Area Admin account ${prev.email} (${prev.areaName})`,
        previousValues: { email: prev.email, status: prev.status, areaId: prev.areaId },
        newValues: null,
    });
    return { ok: true };
});
/**
 * 8. Super Admin OR Active Area Admin (canApproveNewMasjids): Review pending masjid submission.
 */
exports.reviewMasjidSubmission = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const submissionId = String(data.submissionId ?? "").trim();
    const decision = String(data.decision ?? "");
    const reviewNote = String(data.reviewNote ?? "").trim().slice(0, 300);
    if (!(0, security_1.isValidSlug)(submissionId) || !["approved", "rejected"].includes(decision)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid submissionId or decision.");
    }
    const subRef = db.collection("masjid_submissions").doc(submissionId);
    const subSnap = await subRef.get();
    if (!subSnap.exists)
        throw new https_1.HttpsError("not-found", "Submission not found.");
    const sub = subSnap.data();
    const actor = await requireActiveAreaAdminPermission(request, sub.areaId, "canApproveNewMasjids");
    if (!actor.isSuper && sub.status !== "pending") {
        throw new https_1.HttpsError("failed-precondition", "Only Super Admin can override a reviewed submission.");
    }
    if (decision === "rejected" && !reviewNote && !actor.isSuper) {
        throw new https_1.HttpsError("invalid-argument", "A rejection reason is required.");
    }
    // Prevent accidental duplicate masjid creation in the same area
    if (decision === "approved" && !actor.isSuper && data.allowDuplicate !== true) {
        const existingSnap = await db
            .collection("masjids")
            .where("areaId", "==", sub.areaId)
            .where("status", "==", "approved")
            .get();
        const norm = String(sub.name || "").trim().toLowerCase();
        const dup = existingSnap.docs.find((d) => String(d.data().name || "").trim().toLowerCase() === norm);
        if (dup) {
            throw new https_1.HttpsError("already-exists", `A masjid named "${dup.data().name}" is already approved in this area. Verify before overriding.`);
        }
    }
    const now = firestore_1.FieldValue.serverTimestamp();
    const batch = db.batch();
    batch.update(subRef, { status: decision, reviewNote, reviewedBy: actor.uid, updatedAt: now });
    if (decision === "approved") {
        const defSnap = await db.collection("default_prayer_times").where("active", "==", true).get();
        const defDocs = defSnap.docs.map((d) => d.data());
        const fallbackSched = defDocs.find((d) => d.isDefault === true) || defDocs[0] || null;
        const masjidRef = db.collection("masjids").doc();
        const photoUrl = sanitizePhotoUrl(sub.photoUrl);
        const fallbackJummah = fallbackSched && (0, security_1.isValidTime)(fallbackSched.jummah) ? String(fallbackSched.jummah).trim() : null;
        const jummah = (0, security_1.isValidTime)(sub.jummah) ? sub.jummah : fallbackJummah;
        batch.set(masjidRef, {
            name: sub.name,
            areaId: sub.areaId,
            areaName: sub.areaName,
            address: sub.address,
            latitude: sub.latitude,
            longitude: sub.longitude,
            fajr: (0, security_1.isValidTime)(sub.fajr) ? sub.fajr : ((0, security_1.isValidTime)(fallbackSched?.fajr) ? fallbackSched.fajr : "05:15"),
            zuhr: (0, security_1.isValidTime)(sub.zuhr) ? sub.zuhr : ((0, security_1.isValidTime)(fallbackSched?.zuhr) ? fallbackSched.zuhr : "13:15"),
            asr: (0, security_1.isValidTime)(sub.asr) ? sub.asr : ((0, security_1.isValidTime)(fallbackSched?.asr) ? fallbackSched.asr : "16:45"),
            maghrib: (0, security_1.isValidTime)(sub.maghrib) ? sub.maghrib : ((0, security_1.isValidTime)(fallbackSched?.maghrib) ? fallbackSched.maghrib : "18:05"),
            isha: (0, security_1.isValidTime)(sub.isha) ? sub.isha : ((0, security_1.isValidTime)(fallbackSched?.isha) ? fallbackSched.isha : "19:45"),
            ...(jummah ? { jummah } : {}),
            ...(photoUrl ? { photoUrl } : {}),
            status: "approved",
            submittedBy: sub.userId,
            approvedBy: actor.uid,
            createdAt: now,
            updatedAt: now,
        });
    }
    await batch.commit();
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: actor.isSuper ? "super_admin" : "area_admin",
        actorEmail: actor.email,
        action: decision === "approved" ? "APPROVE_NEW_MASJID" : "REJECT_NEW_MASJID",
        targetCollection: "masjid_submissions",
        targetId: submissionId,
        areaId: sub.areaId,
        summary: `${decision.toUpperCase()} masjid submission: ${sub.name}${reviewNote ? ` — ${reviewNote}` : ""}`,
        previousValues: { status: sub.status },
        newValues: { status: decision, name: sub.name, address: sub.address, reviewNote },
    });
    return { ok: true, decision };
});
/**
 * 9. Super Admin OR Active Area Admin (canApproveMasjidDetails): Update approved Masjid details.
 */
exports.updateMasjidDetails = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const masjidId = String(data.masjidId ?? "").trim();
    if (!(0, security_1.isValidSlug)(masjidId))
        throw new https_1.HttpsError("invalid-argument", "Invalid masjidId.");
    const ref = db.collection("masjids").doc(masjidId);
    const snap = await ref.get();
    if (!snap.exists)
        throw new https_1.HttpsError("not-found", "Masjid not found.");
    const prev = snap.data();
    const actor = await requireActiveAreaAdminPermission(request, prev.areaId, "canApproveMasjidDetails");
    const name = String(data.name ?? prev.name).trim().slice(0, 120);
    const address = String(data.address ?? prev.address).trim().slice(0, 300);
    const latitude = Number(data.latitude ?? prev.latitude);
    const longitude = Number(data.longitude ?? prev.longitude);
    if (name.length < 2 || address.length < 4 || Number.isNaN(latitude) || Number.isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
        throw new https_1.HttpsError("invalid-argument", "Invalid masjid details or coordinates.");
    }
    const nextPhotoUrl = data.photoUrl === undefined
        ? sanitizePhotoUrl(prev.photoUrl)
        : data.photoUrl === null || data.photoUrl === ""
            ? null
            : sanitizePhotoUrl(data.photoUrl);
    if (data.photoUrl !== undefined &&
        data.photoUrl !== null &&
        data.photoUrl !== "" &&
        !nextPhotoUrl) {
        throw new https_1.HttpsError("invalid-argument", "Invalid photoUrl (must be https:// or compressed data:image/* <= 280KB).");
    }
    await ref.update({
        name,
        address,
        latitude,
        longitude,
        photoUrl: nextPhotoUrl,
        approvedBy: actor.uid,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: actor.isSuper ? "super_admin" : "area_admin",
        actorEmail: actor.email,
        action: "UPDATE_MASJID_DETAILS",
        targetCollection: "masjids",
        targetId: masjidId,
        areaId: prev.areaId,
        summary: `Updated masjid details for ${name}`,
        previousValues: { name: prev.name, address: prev.address, latitude: prev.latitude, longitude: prev.longitude, hasPhoto: Boolean(prev.photoUrl) },
        newValues: { name, address, latitude, longitude, hasPhoto: Boolean(nextPhotoUrl) },
    });
    return { ok: true };
});
/**
 * 10. Super Admin OR Active Area Admin (canApprovePrayerTimings): Review prayer timing update request.
 */
exports.reviewTimingRequest = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const requestId = String(data.requestId ?? "").trim();
    const decision = String(data.decision ?? "");
    const reviewNote = String(data.reviewNote ?? "").trim().slice(0, 300);
    if (!(0, security_1.isValidSlug)(requestId) || !["approved", "rejected"].includes(decision)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid requestId or decision.");
    }
    const reqRef = db.collection("timing_requests").doc(requestId);
    const reqSnap = await reqRef.get();
    if (!reqSnap.exists)
        throw new https_1.HttpsError("not-found", "Timing request not found.");
    const req = reqSnap.data();
    const actor = await requireActiveAreaAdminPermission(request, req.areaId, "canApprovePrayerTimings");
    if (!actor.isSuper && req.status !== "pending") {
        throw new https_1.HttpsError("failed-precondition", "Only Super Admin can override a reviewed request.");
    }
    if (decision === "rejected" && !reviewNote && !actor.isSuper) {
        throw new https_1.HttpsError("invalid-argument", "A rejection reason is required.");
    }
    const masjidRef = db.collection("masjids").doc(req.masjidId);
    const masjidSnap = await masjidRef.get();
    const prevMasjid = masjidSnap.exists ? masjidSnap.data() : {};
    const now = firestore_1.FieldValue.serverTimestamp();
    const batch = db.batch();
    batch.update(reqRef, { status: decision, reviewNote, reviewedBy: actor.uid, updatedAt: now });
    if (decision === "approved" && masjidSnap.exists) {
        batch.update(masjidRef, {
            fajr: req.fajr,
            zuhr: req.zuhr,
            asr: req.asr,
            maghrib: req.maghrib,
            isha: req.isha,
            ...((0, security_1.isValidTime)(req.jummah) ? { jummah: req.jummah } : {}),
            approvedBy: actor.uid,
            updatedAt: now,
        });
    }
    await batch.commit();
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: actor.isSuper ? "super_admin" : "area_admin",
        actorEmail: actor.email,
        action: decision === "approved" ? "APPROVE_PRAYER_TIMINGS" : "REJECT_PRAYER_TIMINGS",
        targetCollection: "timing_requests",
        targetId: requestId,
        areaId: req.areaId,
        summary: `${decision.toUpperCase()} timings for ${req.masjidName}${reviewNote ? ` — ${reviewNote}` : ""}`,
        previousValues: {
            status: req.status,
            fajr: prevMasjid.fajr || null,
            zuhr: prevMasjid.zuhr || null,
            asr: prevMasjid.asr || null,
            maghrib: prevMasjid.maghrib || null,
            isha: prevMasjid.isha || null,
            jummah: prevMasjid.jummah || null,
        },
        newValues: {
            status: decision,
            fajr: req.fajr,
            zuhr: req.zuhr,
            asr: req.asr,
            maghrib: req.maghrib,
            isha: req.isha,
            jummah: req.jummah || null,
            reviewNote,
        },
    });
    return { ok: true, decision };
});
/**
 * 10b. Super Admin OR Active Area Admin (canManageRamadan): Save draft/pending or publish Ramadan calendar with version history.
 */
exports.saveAreaRamadanCalendar = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const areaId = String(data.areaId ?? "").trim();
    const areaName = String(data.areaName ?? "").trim().slice(0, 120);
    const yearHijri = Number(data.yearHijri);
    const yearGregorian = Number(data.yearGregorian);
    const status = data.status === "pending" ? "pending" : "approved";
    const rawEntries = Array.isArray(data.entries) ? data.entries : [];
    if (!(0, security_1.isValidSlug)(areaId) || !areaName) {
        throw new https_1.HttpsError("invalid-argument", "Valid areaId and areaName are required.");
    }
    if (!Number.isInteger(yearHijri) || yearHijri < 1440 || yearHijri > 1600) {
        throw new https_1.HttpsError("invalid-argument", "Hijri year must be between 1440 and 1600.");
    }
    if (!Number.isInteger(yearGregorian) || yearGregorian < 2020 || yearGregorian > 2200) {
        throw new https_1.HttpsError("invalid-argument", "Gregorian year must be between 2020 and 2200.");
    }
    if (rawEntries.length === 0 || rawEntries.length > 30) {
        throw new https_1.HttpsError("invalid-argument", "Provide between 1 and 30 daily Ramadan entries.");
    }
    const actor = await requireActiveAreaAdminPermission(request, areaId, "canManageRamadan");
    const entries = rawEntries.map((item, idx) => {
        const row = (item ?? {});
        const day = Number(row.day) || idx + 1;
        const gregorianDate = String(row.gregorianDate ?? "").trim();
        const sehri = String(row.sehri ?? "").trim();
        const iftar = String(row.iftar ?? "").trim();
        if (day < 1 || day > 30 || !/^\d{4}-\d{2}-\d{2}$/.test(gregorianDate) || !(0, security_1.isValidTime)(sehri) || !(0, security_1.isValidTime)(iftar)) {
            throw new https_1.HttpsError("invalid-argument", `Invalid entry at row ${idx + 1}: use date YYYY-MM-DD and HH:mm for Sehri/Iftar.`);
        }
        return { day, gregorianDate, sehri, iftar };
    });
    const docId = `${areaId}_${yearHijri}`;
    const calRef = db.collection("ramadan_calendars").doc(docId);
    const existing = await calRef.get();
    const prevData = existing.exists ? existing.data() : null;
    const nextVersion = prevData ? Number(prevData.version || 1) + 1 : 1;
    const now = firestore_1.FieldValue.serverTimestamp();
    const batch = db.batch();
    if (prevData) {
        const verRef = db.collection("ramadan_calendar_versions").doc();
        batch.set(verRef, {
            calendarId: docId,
            areaId,
            areaName: prevData.areaName || areaName,
            yearHijri,
            yearGregorian: prevData.yearGregorian || yearGregorian,
            version: Number(prevData.version || 1),
            status: prevData.status || "approved",
            entries: prevData.entries || [],
            savedBy: prevData.updatedBy || null,
            archivedBy: actor.uid,
            archivedAt: now,
        });
    }
    batch.set(calRef, {
        areaId,
        areaName,
        yearHijri,
        yearGregorian,
        entries,
        status,
        version: nextVersion,
        updatedBy: actor.uid,
        createdAt: prevData?.createdAt || now,
        updatedAt: now,
    });
    await batch.commit();
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: actor.isSuper ? "super_admin" : "area_admin",
        actorEmail: actor.email,
        action: status === "approved" ? "AREA_PUBLISH_RAMADAN" : "AREA_SUBMIT_RAMADAN_DRAFT",
        targetCollection: "ramadan_calendars",
        targetId: docId,
        areaId,
        summary: `${status === "approved" ? "Published" : "Submitted pending"} Ramadan ${yearHijri} v${nextVersion} for ${areaName} (${entries.length} days)`,
        previousValues: prevData ? { version: prevData.version || 1, status: prevData.status, days: prevData.entries?.length || 0 } : null,
        newValues: { version: nextVersion, status, days: entries.length },
    });
    return { ok: true, id: docId, version: nextVersion, status };
});
/**
 * 11. Super Admin OR Active Area Admin (canManageArea): Update permitted assigned area details.
 */
exports.updateAssignedAreaInfo = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const areaId = String(data.areaId ?? "").trim();
    if (!(0, security_1.isValidSlug)(areaId))
        throw new https_1.HttpsError("invalid-argument", "Invalid areaId.");
    if (PREDEFINED_KARACHI_TOWN_IDS.has(areaId)) {
        throw new https_1.HttpsError("failed-precondition", "Predefined Karachi Town details and coordinates are locked by system policy.");
    }
    const actor = await requireActiveAreaAdminPermission(request, areaId, "canManageArea");
    const ref = db.collection("areas").doc(areaId);
    const snap = await ref.get();
    if (!snap.exists)
        throw new https_1.HttpsError("not-found", "Area not found.");
    const prev = snap.data();
    const nameEn = String(data.nameEn ?? prev.nameEn).trim().slice(0, 120);
    const nameUr = String(data.nameUr ?? prev.nameUr).trim().slice(0, 120);
    const latitude = Number(data.latitude ?? prev.latitude);
    const longitude = Number(data.longitude ?? prev.longitude);
    if (!nameEn || !nameUr || Number.isNaN(latitude) || Number.isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
        throw new https_1.HttpsError("invalid-argument", "Invalid area fields.");
    }
    await ref.update({ nameEn, nameUr, latitude, longitude, updatedAt: firestore_1.FieldValue.serverTimestamp() });
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: actor.isSuper ? "super_admin" : "area_admin",
        actorEmail: actor.email,
        action: "UPDATE_ASSIGNED_AREA",
        targetCollection: "areas",
        targetId: areaId,
        areaId,
        summary: `Updated area metadata for ${nameEn}`,
        previousValues: { nameEn: prev.nameEn, nameUr: prev.nameUr, latitude: prev.latitude, longitude: prev.longitude },
        newValues: { nameEn, nameUr, latitude, longitude },
    });
    return { ok: true };
});
/**
 * 12. Super Admin OR Active Area Admin (canViewReports): Assigned-area summary report + detailed lists.
 */
exports.getAreaReports = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const areaId = String(data.areaId ?? "").trim();
    if (!(0, security_1.isValidSlug)(areaId))
        throw new https_1.HttpsError("invalid-argument", "Invalid areaId.");
    await requireActiveAreaAdminPermission(request, areaId, "canViewReports");
    const [masjidsSnap, subsSnap, timingsSnap, ramadanSnap, versionsSnap] = await Promise.all([
        db.collection("masjids").where("areaId", "==", areaId).where("status", "==", "approved").get(),
        db.collection("masjid_submissions").where("areaId", "==", areaId).get(),
        db.collection("timing_requests").where("areaId", "==", areaId).get(),
        db.collection("ramadan_calendars").where("areaId", "==", areaId).get(),
        db.collection("ramadan_calendar_versions").where("areaId", "==", areaId).limit(50).get(),
    ]);
    const toIso = (val) => val && typeof val === "object" && "toDate" in val && typeof val.toDate === "function"
        ? val.toDate().toISOString()
        : null;
    const approvedMasjidsList = masjidsSnap.docs.map((d) => {
        const m = d.data();
        return {
            id: d.id,
            name: m.name,
            address: m.address,
            fajr: m.fajr,
            zuhr: m.zuhr,
            asr: m.asr,
            maghrib: m.maghrib,
            isha: m.isha,
            jummah: m.jummah || null,
            updatedAt: toIso(m.updatedAt),
        };
    });
    const subsAll = subsSnap.docs.map((d) => {
        const s = d.data();
        return {
            id: d.id,
            name: s.name,
            address: s.address,
            status: s.status,
            reviewNote: s.reviewNote || "",
            createdAt: toIso(s.createdAt),
            updatedAt: toIso(s.updatedAt),
        };
    });
    const timingsAll = timingsSnap.docs.map((d) => {
        const r = d.data();
        return {
            id: d.id,
            masjidName: r.masjidName,
            fajr: r.fajr,
            zuhr: r.zuhr,
            asr: r.asr,
            maghrib: r.maghrib,
            isha: r.isha,
            jummah: r.jummah || null,
            status: r.status,
            reviewNote: r.reviewNote || "",
            updatedAt: toIso(r.updatedAt),
        };
    });
    const ramadanHistoryList = [
        ...ramadanSnap.docs.map((d) => {
            const c = d.data();
            return {
                id: d.id,
                yearHijri: c.yearHijri,
                yearGregorian: c.yearGregorian,
                version: Number(c.version || 1),
                status: c.status,
                days: Array.isArray(c.entries) ? c.entries.length : 0,
                updatedAt: toIso(c.updatedAt),
                isCurrent: true,
            };
        }),
        ...versionsSnap.docs.map((d) => {
            const v = d.data();
            return {
                id: d.id,
                yearHijri: v.yearHijri,
                yearGregorian: v.yearGregorian,
                version: Number(v.version || 1),
                status: v.status || "approved",
                days: Array.isArray(v.entries) ? v.entries.length : 0,
                updatedAt: toIso(v.archivedAt),
                isCurrent: false,
            };
        }),
    ].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    return {
        areaId,
        approvedMasjids: masjidsSnap.size,
        pendingMasjidSubmissions: subsAll.filter((d) => d.status === "pending").length,
        approvedMasjidSubmissions: subsAll.filter((d) => d.status === "approved").length,
        rejectedMasjidSubmissions: subsAll.filter((d) => d.status === "rejected").length,
        pendingTimingRequests: timingsAll.filter((d) => d.status === "pending").length,
        approvedTimingRequests: timingsAll.filter((d) => d.status === "approved").length,
        ramadanCalendars: ramadanSnap.docs.filter((d) => d.data().status === "approved").length,
        pendingRamadanCalendars: ramadanSnap.docs.filter((d) => d.data().status === "pending").length,
        approvedMasjidsList,
        rejectedSubmissionsList: subsAll.filter((d) => d.status === "rejected"),
        pendingSubmissionsList: subsAll.filter((d) => d.status === "pending"),
        timingHistoryList: timingsAll,
        ramadanHistoryList,
    };
});
/**
 * 13. Super Admin OR Active Area Admin (canViewActivityHistory): Sanitized area-scoped audit logs.
 */
exports.getAreaActivityHistory = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const areaId = String(data.areaId ?? "").trim();
    if (!(0, security_1.isValidSlug)(areaId))
        throw new https_1.HttpsError("invalid-argument", "Invalid areaId.");
    const actor = await requireActiveAreaAdminPermission(request, areaId, "canViewActivityHistory");
    const snap = await db
        .collection("audit_logs")
        .where("areaId", "==", areaId)
        .orderBy("createdAt", "desc")
        .limit(100)
        .get();
    return {
        logs: snap.docs.map((d) => {
            const log = d.data();
            return {
                id: d.id,
                action: log.action,
                actorRole: log.actorRole,
                actorEmail: actor.isSuper ? log.actorEmail || null : null,
                targetCollection: log.targetCollection,
                targetId: log.targetId,
                summary: log.summary || "",
                previousValues: (0, security_1.sanitizeAuditMap)(log.previousValues),
                newValues: (0, security_1.sanitizeAuditMap)(log.newValues),
                createdAt: log.createdAt?.toDate ? log.createdAt.toDate().toISOString() : null,
            };
        }),
    };
});
/**
 * 14. Super Admin ONLY: Activate, deactivate, suspend, or restore a community user account.
 */
exports.setUserAccountStatus = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    const data = (request.data ?? {});
    const targetUid = String(data.uid ?? "").trim();
    const status = String(data.status ?? "");
    if (!(0, security_1.isValidSlug)(targetUid) || !["active", "inactive", "suspended"].includes(status)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid user ID or status.");
    }
    const ref = db.collection("users").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists)
        throw new https_1.HttpsError("not-found", "User profile not found.");
    const prev = snap.data();
    try {
        await admin.auth().updateUser(targetUid, { disabled: status !== "active" });
        if (status !== "active") {
            await admin.auth().revokeRefreshTokens(targetUid);
        }
    }
    catch {
        // Allow Firestore profile status update even if user record was managed externally
    }
    await ref.update({ status, updatedAt: firestore_1.FieldValue.serverTimestamp() });
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "SET_USER_STATUS",
        targetCollection: "users",
        targetId: targetUid,
        areaId: prev.areaId || undefined,
        summary: `Set user ${prev.displayName || targetUid} status to ${status}`,
        previousValues: { status: prev.status || "active" },
        newValues: { status },
    });
    return { ok: true, status };
});
/**
 * 15. Super Admin OR Active Area Admin (canPublishAreaNotices for own area):
 *     Publish a system, prayer, or Ramadan notification to all users or a selected area.
 */
exports.publishSystemNotification = (0, https_1.onCall)(async (request) => {
    const data = (request.data ?? {});
    const title = String(data.title ?? "").trim().slice(0, 120);
    const body = String(data.body ?? "").trim().slice(0, 600);
    const audience = data.audience === "area" ? "area" : "all";
    const category = ["prayer", "ramadan", "general"].includes(String(data.category))
        ? String(data.category)
        : "general";
    const areaId = audience === "area" ? String(data.areaId ?? "").trim() : null;
    const areaName = audience === "area" ? String(data.areaName ?? "").trim().slice(0, 120) : null;
    if (title.length < 2 || body.length < 2) {
        throw new https_1.HttpsError("invalid-argument", "Notification title and message are required.");
    }
    if (audience === "area" && (!areaId || !(0, security_1.isValidSlug)(areaId))) {
        throw new https_1.HttpsError("invalid-argument", "Select a valid target area.");
    }
    let actor;
    if (audience === "area" && areaId) {
        actor = await requireActiveAreaAdminPermission(request, areaId, "canPublishAreaNotices");
    }
    else {
        const superActor = await requireSuperAdmin(request);
        actor = { ...superActor, isSuper: true };
    }
    const imageUrl = sanitizePhotoUrl(data.imageUrl);
    if (data.imageUrl !== undefined &&
        data.imageUrl !== null &&
        data.imageUrl !== "" &&
        !imageUrl) {
        throw new https_1.HttpsError("invalid-argument", "Invalid imageUrl (must be https:// or compressed data:image/* <= 280KB).");
    }
    const ref = await db.collection("system_notifications").add({
        title,
        body,
        audience,
        category,
        areaId,
        areaName,
        ...(imageUrl ? { imageUrl } : {}),
        deliveryStatus: "published",
        sentBy: actor.uid,
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    });
    // Best-effort FCM topic fan-out (Spark plan Android app also delivers directly via Firestore + WorkManager)
    const topic = audience === "area" && areaId ? `area_${areaId}` : "all_users";
    let fcmDispatched = false;
    try {
        await admin.messaging().send({
            topic,
            notification: {
                title,
                body,
                ...(imageUrl && imageUrl.startsWith("https://") && imageUrl.length <= 2000 ? { imageUrl } : {}),
            },
            data: {
                notificationId: ref.id,
                title,
                body,
                category,
                audience,
                areaId: areaId || "",
                areaName: areaName || "",
                imageUrl: imageUrl && imageUrl.startsWith("https://") && imageUrl.length <= 1800 ? imageUrl : "",
            },
        });
        fcmDispatched = true;
    }
    catch {
        // Non-fatal: Android app delivers announcement notifications via Firestore listener & WorkManager
    }
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: actor.isSuper ? "super_admin" : "area_admin",
        actorEmail: actor.email,
        action: "PUBLISH_NOTIFICATION",
        targetCollection: "system_notifications",
        targetId: ref.id,
        areaId: areaId || undefined,
        summary: `Published ${category} notification (${audience}${areaName ? `: ${areaName}` : ""}): ${title}`,
        newValues: { title, audience, category, areaId, hasImage: Boolean(imageUrl), fcmDispatched },
    });
    return { ok: true, id: ref.id, deliveryStatus: "published", fcmDispatched };
});
/**
 * 16. Super Admin ONLY: Create or promote another Super Admin with customUserClaims({ role: "super_admin" }).
 */
exports.createOrPromoteSuperAdmin = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    await enforceRateLimit(`create_super_admin_${actor.uid}`, 10, 600);
    const data = (request.data ?? {});
    const email = String(data.email ?? "").trim().toLowerCase();
    const displayName = String(data.displayName ?? "").trim().slice(0, 80);
    const optionalPassword = typeof data.password === "string" ? data.password : "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
        throw new https_1.HttpsError("invalid-argument", "A valid email address is required.");
    }
    if (!displayName) {
        throw new https_1.HttpsError("invalid-argument", "Display name is required.");
    }
    if (email === SUPER_ADMIN_EMAIL) {
        throw new https_1.HttpsError("failed-precondition", "Primary owner account is already bootstrapped as Super Admin.");
    }
    let userRecord;
    let createdNewAuth = false;
    try {
        userRecord = await admin.auth().getUserByEmail(email);
        await admin.auth().updateUser(userRecord.uid, {
            displayName,
            disabled: false,
        });
    }
    catch {
        if (optionalPassword) {
            const pwCheck = (0, security_1.validateStrongPassword)(optionalPassword);
            if (!pwCheck.ok) {
                throw new https_1.HttpsError("invalid-argument", pwCheck.reason || "Strong password is required.");
            }
        }
        userRecord = await admin.auth().createUser({
            email,
            displayName,
            ...(optionalPassword ? { password: optionalPassword } : {}),
            emailVerified: true,
            disabled: false,
        });
        createdNewAuth = true;
    }
    await admin.auth().setCustomUserClaims(userRecord.uid, { role: "super_admin" });
    await admin.auth().revokeRefreshTokens(userRecord.uid);
    const now = firestore_1.FieldValue.serverTimestamp();
    await db.collection("admins").doc(userRecord.uid).set({
        userId: userRecord.uid,
        email,
        displayName,
        role: "super_admin",
        status: "active",
        isOwner: false,
        createdBy: actor.email,
        createdAt: now,
        updatedAt: now,
    }, { merge: true });
    let resetLink = null;
    let emailSent = false;
    if (!optionalPassword) {
        try {
            resetLink = await admin.auth().generatePasswordResetLink(email, { url: SUPER_ADMIN_APP_URL });
            const emailContent = (0, security_1.buildPasswordResetEmail)({
                panelTitle: "Super Admin Panel",
                email,
                resetLink,
                supportEmail: SUPPORT_EMAIL,
            });
            const sendRes = await (0, email_1.sendMailViaSmtp)({
                to: email,
                subject: "GHOUSIYA ISLAMIC – Super Admin Access Granted",
                text: `Assalamu Alaikum ${displayName},\n\nYou have been granted Super Admin access for GHOUSIYA ISLAMIC.\nOpen the link below to set/confirm your password and sign in at ${SUPER_ADMIN_APP_URL}:\n\n${resetLink}\n\nSupport: ${SUPPORT_EMAIL}`,
                html: emailContent.html,
            });
            emailSent = sendRes.sent;
        }
        catch {
            // Reset link generation fallback
        }
    }
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "CREATE_SUPER_ADMIN",
        targetCollection: "admins",
        targetId: userRecord.uid,
        summary: `Granted Super Admin access to ${email} (${createdNewAuth ? "new account" : "promoted existing account"})`,
        newValues: { email, displayName, role: "super_admin", status: "active" },
    });
    return {
        ok: true,
        uid: userRecord.uid,
        email,
        displayName,
        createdNewAuth,
        emailSent,
        resetLink: emailSent ? null : resetLink,
    };
});
/**
 * 17. Super Admin ONLY: Suspend, revoke, or re-activate a delegated Super Admin.
 */
exports.updateSuperAdminStatus = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    const data = (request.data ?? {});
    const targetUid = String(data.uid ?? "").trim();
    const status = String(data.status ?? "");
    const displayName = data.displayName ? String(data.displayName).trim().slice(0, 80) : null;
    if (!(0, security_1.isValidSlug)(targetUid) || !["active", "suspended", "revoked"].includes(status)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid target UID or status.");
    }
    if (targetUid === actor.uid) {
        throw new https_1.HttpsError("failed-precondition", "You cannot suspend or revoke your own active Super Admin session.");
    }
    const ref = db.collection("admins").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Super Admin record not found.");
    }
    const prev = snap.data();
    const targetEmail = String(prev.email || "").toLowerCase();
    if (prev.isOwner === true || targetEmail === SUPER_ADMIN_EMAIL) {
        throw new https_1.HttpsError("failed-precondition", "Primary owner Super Admin account cannot be modified.");
    }
    await ref.update({
        status,
        ...(displayName ? { displayName } : {}),
        updatedBy: actor.email,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    const isActive = status === "active";
    try {
        await admin.auth().setCustomUserClaims(targetUid, { role: isActive ? "super_admin" : "disabled" });
        await admin.auth().updateUser(targetUid, { disabled: !isActive });
        if (!isActive) {
            await admin.auth().revokeRefreshTokens(targetUid);
        }
    }
    catch {
        // Allow Firestore update if Auth record was removed externally
    }
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "UPDATE_SUPER_ADMIN_STATUS",
        targetCollection: "admins",
        targetId: targetUid,
        summary: `Updated Super Admin ${targetEmail} status from ${prev.status || "active"} to ${status}`,
        previousValues: { status: prev.status || "active", displayName: prev.displayName },
        newValues: { status, ...(displayName ? { displayName } : {}) },
    });
    return { ok: true, status };
});
/**
 * 18. Super Admin ONLY: Remove a delegated Super Admin and clear their Super Admin claim.
 */
exports.deleteSuperAdmin = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    const data = (request.data ?? {});
    const targetUid = String(data.uid ?? "").trim();
    if (!(0, security_1.isValidSlug)(targetUid)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid target UID.");
    }
    if (targetUid === actor.uid) {
        throw new https_1.HttpsError("failed-precondition", "You cannot remove your own active Super Admin account.");
    }
    const ref = db.collection("admins").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Super Admin record not found.");
    }
    const prev = snap.data();
    const targetEmail = String(prev.email || "").toLowerCase();
    if (prev.isOwner === true || targetEmail === SUPER_ADMIN_EMAIL) {
        throw new https_1.HttpsError("failed-precondition", "Primary owner Super Admin account cannot be removed.");
    }
    try {
        await admin.auth().setCustomUserClaims(targetUid, { role: "user" });
        await admin.auth().revokeRefreshTokens(targetUid);
    }
    catch {
        // Ignore missing Auth user
    }
    await ref.delete();
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "DELETE_SUPER_ADMIN",
        targetCollection: "admins",
        targetId: targetUid,
        summary: `Removed Super Admin privileges for ${targetEmail}`,
        previousValues: { email: targetEmail, status: prev.status || "active" },
        newValues: null,
    });
    return { ok: true };
});
/**
 * 19. Super Admin ONLY: Generate a password setup/reset link for a delegated Super Admin.
 */
exports.sendSuperAdminResetLink = (0, https_1.onCall)(async (request) => {
    const actor = await requireSuperAdmin(request);
    const data = (request.data ?? {});
    const targetUid = String(data.uid ?? "").trim();
    if (!(0, security_1.isValidSlug)(targetUid)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid target UID.");
    }
    const snap = await db.collection("admins").doc(targetUid).get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Super Admin record not found.");
    }
    const adminData = snap.data();
    const email = String(adminData.email || "").trim().toLowerCase();
    if (!email) {
        throw new https_1.HttpsError("failed-precondition", "Super Admin email is missing.");
    }
    await admin.auth().revokeRefreshTokens(targetUid);
    const resetLink = await admin.auth().generatePasswordResetLink(email, { url: SUPER_ADMIN_APP_URL });
    const emailContent = (0, security_1.buildPasswordResetEmail)({
        panelTitle: "Super Admin Panel",
        email,
        resetLink,
        supportEmail: SUPPORT_EMAIL,
    });
    const sendRes = await (0, email_1.sendMailViaSmtp)({
        to: email,
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html,
    });
    await writeAuditLog({
        actorUid: actor.uid,
        actorRole: "super_admin",
        actorEmail: actor.email,
        action: "SUPER_ADMIN_RECOVERY_INITIATED",
        targetCollection: "admins",
        targetId: targetUid,
        summary: `Generated password reset link for Super Admin ${email} (emailSent=${sendRes.sent})`,
    });
    return { ok: true, emailSent: sendRes.sent, resetLink: sendRes.sent ? null : resetLink };
});
//# sourceMappingURL=index.js.map