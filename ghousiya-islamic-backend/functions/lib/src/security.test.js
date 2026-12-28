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
const node_test_1 = require("node:test");
const assert = __importStar(require("node:assert/strict"));
const security_1 = require("./security");
(0, node_test_1.test)("All 11 permissions strictly default to false unless explicitly true", () => {
    const defaults = (0, security_1.normalizePermissions)({});
    assert.equal(security_1.PERMISSION_KEYS.length, 11);
    for (const key of security_1.PERMISSION_KEYS) {
        assert.equal(defaults[key], false);
    }
    const partial = (0, security_1.normalizePermissions)({
        canApproveNewMasjids: true,
        canApprovePrayerTimings: "true",
        canManageRamadan: 1,
    });
    assert.equal(partial.canApproveNewMasjids, true);
    assert.equal(partial.canApprovePrayerTimings, false);
    assert.equal(partial.canManageRamadan, false);
    assert.equal(partial.canApproveMasjidDetails, false);
    assert.equal(partial.canManageArea, false);
    assert.equal(partial.canViewReports, false);
    assert.equal(partial.canViewActivityHistory, false);
});
(0, node_test_1.test)("Single-use invite tokens store only SHA-256 hash and match safely", () => {
    const { rawToken, tokenHash } = (0, security_1.generateInviteToken)();
    assert.ok(rawToken.length >= 40);
    assert.equal(tokenHash.length, 64);
    assert.notEqual(rawToken, tokenHash);
    assert.equal((0, security_1.hashToken)(rawToken), tokenHash);
    assert.equal((0, security_1.timingSafeHashMatch)(rawToken, tokenHash), true);
    assert.equal((0, security_1.timingSafeHashMatch)(rawToken + "x", tokenHash), false);
    assert.equal((0, security_1.timingSafeHashMatch)("", tokenHash), false);
});
(0, node_test_1.test)("Strong password policy rejects weak inputs and accepts strong passwords", () => {
    assert.equal((0, security_1.validateStrongPassword)("short1A").ok, false);
    assert.equal((0, security_1.validateStrongPassword)("alllowercase123").ok, false);
    assert.equal((0, security_1.validateStrongPassword)("ALLUPPERCASE123").ok, false);
    assert.equal((0, security_1.validateStrongPassword)("NoNumbersHere").ok, false);
    assert.equal((0, security_1.validateStrongPassword)("StrongPass2026").ok, true);
});
(0, node_test_1.test)("Audit sanitizer strips passwords, tokens, and secrets", () => {
    const sanitized = (0, security_1.sanitizeAuditMap)({
        status: "active",
        canApproveNewMasjids: true,
        password: "secret-password",
        tokenHash: "abc123",
        rawToken: "xyz",
        apiKey: "should-strip",
        areaId: "lahore_1",
    });
    assert.deepEqual(sanitized, {
        status: "active",
        canApproveNewMasjids: true,
        areaId: "lahore_1",
    });
});
(0, node_test_1.test)("Invitation email matches exact subject, includes all fields, escapes HTML, and contains no password", () => {
    const mail = (0, security_1.buildInvitationEmail)({
        adminName: "<script>alert(1)</script>Ali",
        email: "ali@example.com",
        country: "Pakistan",
        city: "Lahore",
        areaName: "Model Town",
        permissions: (0, security_1.normalizePermissions)({ canApproveNewMasjids: true, canManageRamadan: true }),
        activationLink: "https://area.example.com/?activate=abc&invite=inv1",
        loginUrl: "https://area.example.com",
        supportEmail: "ghousiyaonlineofficial@gmail.com",
        expiresInHours: 48,
    });
    assert.equal(mail.subject, "GHOUSIYA ISLAMIC – Your Area Admin Account");
    assert.ok(mail.text.includes("Model Town"));
    assert.ok(mail.text.includes("Approve New Masjids"));
    assert.ok(mail.text.includes("Manage Ramadan Calendar"));
    assert.ok(!mail.html.includes("<script>"));
    assert.ok(mail.html.includes("&lt;script&gt;"));
});
//# sourceMappingURL=security.test.js.map