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
exports.SECRET_FIELD_PATTERN = exports.INVITATION_TTL_HOURS = exports.ADMIN_STATUSES = exports.PERMISSION_LABELS = exports.PERMISSION_KEYS = void 0;
exports.normalizePermissions = normalizePermissions;
exports.normalizeCustomControls = normalizeCustomControls;
exports.extractEnabledPermissionLabels = extractEnabledPermissionLabels;
exports.generateInviteToken = generateInviteToken;
exports.hashToken = hashToken;
exports.timingSafeHashMatch = timingSafeHashMatch;
exports.validateStrongPassword = validateStrongPassword;
exports.isValidTime = isValidTime;
exports.isValidSlug = isValidSlug;
exports.sanitizeAuditMap = sanitizeAuditMap;
exports.escapeHtml = escapeHtml;
exports.buildInvitationEmail = buildInvitationEmail;
exports.buildPasswordResetEmail = buildPasswordResetEmail;
const crypto = __importStar(require("crypto"));
exports.PERMISSION_KEYS = [
    "canApproveNewMasjids",
    "canApproveMasjidDetails",
    "canApprovePrayerTimings",
    "canManageRamadan",
    "canManageArea",
    "canViewReports",
    "canViewActivityHistory",
    "canSharePoster",
    "canPublishAreaNotices",
    "canManageAreaLibrary",
    "canModerateCommunity",
];
exports.PERMISSION_LABELS = {
    canApproveNewMasjids: "Approve New Masjids",
    canApproveMasjidDetails: "Approve Masjid Details",
    canApprovePrayerTimings: "Approve Prayer Timings",
    canManageRamadan: "Manage Ramadan Calendar",
    canManageArea: "Manage Assigned Area",
    canViewReports: "View Reports",
    canViewActivityHistory: "View Activity History",
    canSharePoster: "Share Area Poster",
    canPublishAreaNotices: "Publish Area Notices",
    canManageAreaLibrary: "Manage Area Duas & Library",
    canModerateCommunity: "Moderate Area Community",
};
exports.ADMIN_STATUSES = [
    "invitation_pending",
    "awaiting_activation",
    "pending_approval",
    "active",
    "rejected",
    "suspended",
    "revoked",
];
exports.INVITATION_TTL_HOURS = 48;
exports.SECRET_FIELD_PATTERN = /pass(word)?|token|secret|apikey|api_key|credential|authorization|cookie/i;
/**
 * Normalizes all Area Admin permission flags.
 * Every permission strictly defaults to `false` unless explicitly set to boolean `true`.
 */
function normalizePermissions(input) {
    return {
        canApproveNewMasjids: input?.canApproveNewMasjids === true,
        canApproveMasjidDetails: input?.canApproveMasjidDetails === true,
        canApprovePrayerTimings: input?.canApprovePrayerTimings === true,
        canManageRamadan: input?.canManageRamadan === true,
        canManageArea: input?.canManageArea === true,
        canViewReports: input?.canViewReports === true,
        canViewActivityHistory: input?.canViewActivityHistory === true,
        canSharePoster: input?.canSharePoster === true,
        canPublishAreaNotices: input?.canPublishAreaNotices === true,
        canManageAreaLibrary: input?.canManageAreaLibrary === true,
        canModerateCommunity: input?.canModerateCommunity === true,
    };
}
function normalizeCustomControls(raw) {
    if (!Array.isArray(raw))
        return [];
    const seen = new Set();
    for (const item of raw) {
        const clean = String(item ?? "").trim().slice(0, 80);
        if (clean && /^[a-zA-Z0-9_-]{1,80}$/.test(clean) && !seen.has(clean)) {
            seen.add(clean);
            if (seen.size >= 40)
                break;
        }
    }
    return Array.from(seen);
}
function extractEnabledPermissionLabels(perms) {
    return exports.PERMISSION_KEYS.filter((k) => perms[k]).map((k) => exports.PERMISSION_LABELS[k]);
}
function generateInviteToken() {
    const rawToken = crypto.randomBytes(32).toString("base64url");
    return { rawToken, tokenHash: hashToken(rawToken) };
}
function hashToken(rawToken) {
    return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}
function timingSafeHashMatch(rawToken, expectedHexHash) {
    if (!rawToken || !expectedHexHash || !/^[0-9a-f]{64}$/i.test(expectedHexHash)) {
        return false;
    }
    const actualBuf = Buffer.from(hashToken(rawToken), "hex");
    const expectedBuf = Buffer.from(expectedHexHash, "hex");
    if (actualBuf.length !== expectedBuf.length) {
        return false;
    }
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
function validateStrongPassword(password) {
    if (typeof password !== "string") {
        return { ok: false, reason: "Password is required." };
    }
    if (password.length < 10) {
        return { ok: false, reason: "Password must be at least 10 characters long." };
    }
    if (password.length > 128) {
        return { ok: false, reason: "Password must be 128 characters or fewer." };
    }
    if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        return {
            ok: false,
            reason: "Password must include uppercase letters, lowercase letters, and at least one number.",
        };
    }
    return { ok: true };
}
function isValidTime(val) {
    return typeof val === "string" && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(val);
}
function isValidSlug(val) {
    return typeof val === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(val);
}
/**
 * Removes any field matching secret/password/token patterns before storing inside audit_logs.
 */
function sanitizeAuditMap(input) {
    if (!input || typeof input !== "object")
        return null;
    const clean = {};
    for (const [k, v] of Object.entries(input)) {
        if (exports.SECRET_FIELD_PATTERN.test(k))
            continue;
        if (v === undefined)
            continue;
        clean[k] = v;
    }
    return Object.keys(clean).length > 0 ? clean : null;
}
function escapeHtml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
function buildInvitationEmail(payload) {
    const subject = "GHOUSIYA ISLAMIC – Your Area Admin Account";
    const enabled = extractEnabledPermissionLabels(payload.permissions);
    const permTextList = enabled.length > 0
        ? enabled.map((p) => `  - ${p}`).join("\n")
        : "  - No modules enabled yet (awaiting Super Admin grant)";
    const permHtmlList = enabled.length > 0
        ? enabled.map((p) => `<li>${escapeHtml(p)}</li>`).join("")
        : "<li>No modules enabled yet (awaiting Super Admin grant)</li>";
    const text = [
        `Assalamu Alaikum ${payload.adminName},`,
        "",
        "You have been invited by the Super Admin as an Area Admin for GHOUSIYA ISLAMIC.",
        "",
        `Assigned Country: ${payload.country}`,
        `Assigned City: ${payload.city}`,
        `Assigned Area: ${payload.areaName}`,
        `Registered Email: ${payload.email}`,
        "",
        "Permissions Granted:",
        permTextList,
        "",
        "Password Setup Instructions:",
        `1. Open your single-use activation link (expires in ${payload.expiresInHours} hours):`,
        `   ${payload.activationLink}`,
        "2. Create a strong permanent password (at least 10 characters with uppercase, lowercase, and a number).",
        "3. Complete activation, then sign in at the Area Admin Login Page:",
        `   ${payload.loginUrl}`,
        "",
        "For your security, no permanent password is ever sent by email.",
        "",
        `Support: ${payload.supportEmail}`,
    ].join("\n");
    const html = `<!doctype html>
<html lang="en">
  <body style="font-family: 'Segoe UI', Arial, sans-serif; background:#f4f7f5; padding:24px; color:#10241e;">
    <div style="max-width:600px; margin:0 auto; background:#ffffff; border-radius:14px; overflow:hidden; border:1px solid #d7e2dd;">
      <div style="background:#0a4d3c; color:#ffffff; padding:22px 28px; border-bottom:4px solid #c9a227;">
        <h1 style="margin:0; font-size:20px;">GHOUSIYA ISLAMIC</h1>
        <p style="margin:4px 0 0; color:#e5c76b; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Area Admin Account Invitation</p>
      </div>
      <div style="padding:26px 28px;">
        <p>Assalamu Alaikum <strong>${escapeHtml(payload.adminName)}</strong>,</p>
        <p>You have been assigned as an Area Admin by the Super Admin of <strong>GHOUSIYA ISLAMIC</strong>.</p>
        <table style="width:100%; border-collapse:collapse; margin:16px 0; font-size:14px;">
          <tr><td style="padding:6px 0; color:#4b635b;"><strong>Country</strong></td><td>${escapeHtml(payload.country)}</td></tr>
          <tr><td style="padding:6px 0; color:#4b635b;"><strong>City</strong></td><td>${escapeHtml(payload.city)}</td></tr>
          <tr><td style="padding:6px 0; color:#4b635b;"><strong>Area</strong></td><td>${escapeHtml(payload.areaName)}</td></tr>
          <tr><td style="padding:6px 0; color:#4b635b;"><strong>Registered Email</strong></td><td>${escapeHtml(payload.email)}</td></tr>
        </table>
        <h3 style="margin:18px 0 8px; color:#0a4d3c; font-size:15px;">Permissions Granted</h3>
        <ul style="margin:0 0 18px; padding-left:20px; font-size:14px;">${permHtmlList}</ul>
        <h3 style="margin:18px 0 8px; color:#0a4d3c; font-size:15px;">Password Setup Instructions</h3>
        <ol style="margin:0 0 20px; padding-left:20px; font-size:14px;">
          <li>Click the secure single-use activation button below (expires in ${payload.expiresInHours} hours).</li>
          <li>Create your own strong permanent password (10+ characters, uppercase, lowercase, and a number).</li>
          <li>Sign in using your email and new password on the Area Admin Login Page.</li>
        </ol>
        <div style="margin:24px 0; text-align:center;">
          <a href="${escapeHtml(payload.activationLink)}" style="display:inline-block; background:#0a4d3c; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">Activate Account &amp; Set Password</a>
        </div>
        <p style="font-size:13px; color:#4b635b;">Area Admin Login Page: <a href="${escapeHtml(payload.loginUrl)}" style="color:#0a4d3c;">${escapeHtml(payload.loginUrl)}</a></p>
        <p style="font-size:12px; color:#4b635b; background:#faf3da; padding:10px 12px; border-radius:8px;">
          Security notice: Never share your activation link or password. No permanent password is ever sent via email.
        </p>
        <p style="font-size:12px; color:#4b635b; margin-top:20px;">Support: ${escapeHtml(payload.supportEmail)}</p>
      </div>
    </div>
  </body>
</html>`;
    return { subject, text, html };
}
function buildPasswordResetEmail(params) {
    const subject = `GHOUSIYA ISLAMIC – Password Reset (${params.panelTitle})`;
    const text = [
        `Assalamu Alaikum,`,
        "",
        `A password reset was requested for your ${params.panelTitle} account (${params.email}).`,
        "",
        "Open the secure single-use link below to choose a new permanent password:",
        params.resetLink,
        "",
        "If you did not request this reset, you can safely ignore this email and your password will stay unchanged.",
        "",
        `Support: ${params.supportEmail}`,
    ].join("\n");
    const html = `<!doctype html>
<html lang="en">
  <body style="font-family: 'Segoe UI', Arial, sans-serif; background:#f4f7f5; padding:24px; color:#10241e;">
    <div style="max-width:560px; margin:0 auto; background:#ffffff; border-radius:14px; overflow:hidden; border:1px solid #d7e2dd;">
      <div style="background:#0a4d3c; color:#ffffff; padding:20px 26px; border-bottom:4px solid #c9a227;">
        <h1 style="margin:0; font-size:19px;">GHOUSIYA ISLAMIC</h1>
        <p style="margin:4px 0 0; color:#e5c76b; font-size:12px; text-transform:uppercase;">${escapeHtml(params.panelTitle)} Password Reset</p>
      </div>
      <div style="padding:24px 26px;">
        <p>A password reset was requested for <strong>${escapeHtml(params.email)}</strong>.</p>
        <div style="margin:22px 0; text-align:center;">
          <a href="${escapeHtml(params.resetLink)}" style="display:inline-block; background:#0a4d3c; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">Reset Password</a>
        </div>
        <p style="font-size:12px; color:#4b635b;">If you did not request this change, ignore this message. No password is ever sent by email.</p>
        <p style="font-size:12px; color:#4b635b; margin-top:18px;">Support: ${escapeHtml(params.supportEmail)}</p>
      </div>
    </div>
  </body>
</html>`;
    return { subject, text, html };
}
//# sourceMappingURL=security.js.map