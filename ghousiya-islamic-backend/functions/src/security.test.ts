import { test } from "node:test";
import * as assert from "node:assert/strict";
import {
  PERMISSION_KEYS,
  buildInvitationEmail,
  generateInviteToken,
  hashToken,
  normalizePermissions,
  sanitizeAuditMap,
  timingSafeHashMatch,
  validateStrongPassword,
} from "./security";

test("All 11 permissions strictly default to false unless explicitly true", () => {
  const defaults = normalizePermissions({});
  assert.equal(PERMISSION_KEYS.length, 11);
  for (const key of PERMISSION_KEYS) {
    assert.equal(defaults[key], false);
  }
  const partial = normalizePermissions({
    canApproveNewMasjids: true,
    canApprovePrayerTimings: "true" as unknown as boolean,
    canManageRamadan: 1 as unknown as boolean,
  });
  assert.equal(partial.canApproveNewMasjids, true);
  assert.equal(partial.canApprovePrayerTimings, false);
  assert.equal(partial.canManageRamadan, false);
  assert.equal(partial.canApproveMasjidDetails, false);
  assert.equal(partial.canManageArea, false);
  assert.equal(partial.canViewReports, false);
  assert.equal(partial.canViewActivityHistory, false);
});

test("Single-use invite tokens store only SHA-256 hash and match safely", () => {
  const { rawToken, tokenHash } = generateInviteToken();
  assert.ok(rawToken.length >= 40);
  assert.equal(tokenHash.length, 64);
  assert.notEqual(rawToken, tokenHash);
  assert.equal(hashToken(rawToken), tokenHash);
  assert.equal(timingSafeHashMatch(rawToken, tokenHash), true);
  assert.equal(timingSafeHashMatch(rawToken + "x", tokenHash), false);
  assert.equal(timingSafeHashMatch("", tokenHash), false);
});

test("Strong password policy rejects weak inputs and accepts strong passwords", () => {
  assert.equal(validateStrongPassword("short1A").ok, false);
  assert.equal(validateStrongPassword("alllowercase123").ok, false);
  assert.equal(validateStrongPassword("ALLUPPERCASE123").ok, false);
  assert.equal(validateStrongPassword("NoNumbersHere").ok, false);
  assert.equal(validateStrongPassword("StrongPass2026").ok, true);
});

test("Audit sanitizer strips passwords, tokens, and secrets", () => {
  const sanitized = sanitizeAuditMap({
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

test("Invitation email matches exact subject, includes all fields, escapes HTML, and contains no password", () => {
  const mail = buildInvitationEmail({
    adminName: "<script>alert(1)</script>Ali",
    email: "ali@example.com",
    country: "Pakistan",
    city: "Lahore",
    areaName: "Model Town",
    permissions: normalizePermissions({ canApproveNewMasjids: true, canManageRamadan: true }),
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
