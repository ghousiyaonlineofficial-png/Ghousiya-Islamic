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
const admin = __importStar(require("firebase-admin"));
const firestore_1 = require("firebase-admin/firestore");
/**
 * One-time trusted backend provisioning script for the initial Super Admin account.
 * Usage:
 *   cd ghousiya-islamic-backend/functions
 *   npm run build
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json npm run provision:super-admin
 *
 * Security:
 * - Never embeds or accepts a plaintext password.
 * - Generates a secure one-time password setup link for the Super Admin to set their own password.
 * - Sets custom claim `{ role: "super_admin" }` and writes `/admins/{uid}` + audit log.
 */
const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || "ghousiyaonlineofficial@gmail.com").toLowerCase();
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ||
    "ai-studio-android-ghousiya-aca9c3a3-7865-4f1a-9487-487f7dcd47ec";
admin.initializeApp();
const db = (0, firestore_1.getFirestore)(DATABASE_ID);
async function run() {
    let user;
    try {
        user = await admin.auth().getUserByEmail(SUPER_ADMIN_EMAIL);
        console.log(`Found existing Firebase Auth user for ${SUPER_ADMIN_EMAIL} (uid=${user.uid})`);
    }
    catch {
        user = await admin.auth().createUser({
            email: SUPER_ADMIN_EMAIL,
            displayName: "Ghousiya Islamic Super Admin",
            emailVerified: true,
            disabled: false,
        });
        console.log(`Created Firebase Auth user for ${SUPER_ADMIN_EMAIL} (uid=${user.uid})`);
    }
    await admin.auth().setCustomUserClaims(user.uid, { role: "super_admin" });
    await admin.auth().updateUser(user.uid, { emailVerified: true, disabled: false });
    await db.collection("admins").doc(user.uid).set({
        userId: user.uid,
        email: SUPER_ADMIN_EMAIL,
        role: "super_admin",
        active: true,
        provisionedAt: firestore_1.FieldValue.serverTimestamp(),
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    await db.collection("audit_logs").add({
        actorUid: "system",
        actorRole: "system",
        actorEmail: SUPER_ADMIN_EMAIL,
        action: "PROVISION_SUPER_ADMIN",
        targetCollection: "admins",
        targetId: user.uid,
        areaId: null,
        summary: `Initial Super Admin provisioned for ${SUPER_ADMIN_EMAIL} (no hardcoded password)`,
        previousValues: null,
        newValues: { role: "super_admin", active: true },
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    });
    const setupLink = await admin.auth().generatePasswordResetLink(SUPER_ADMIN_EMAIL);
    console.log("\nSUCCESS: Super Admin custom claim and /admins record are ready.");
    console.log("Open this one-time link to set the permanent Super Admin password securely:");
    console.log(setupLink);
    console.log("\nNever share or commit this link.");
}
run().catch((err) => {
    console.error("Super Admin provisioning failed:", err);
    process.exit(1);
});
//# sourceMappingURL=provisionSuperAdmin.js.map