import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";

export const SUPER_ADMIN_EMAIL = (
  import.meta.env.VITE_SUPER_ADMIN_EMAIL || "ghousiyaonlineofficial@gmail.com"
).toLowerCase();

const databaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID ||
  "ai-studio-android-ghousiya-aca9c3a3-7865-4f1a-9487-487f7dcd47ec";

const functionsRegion = import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || "us-central1";

export const isFirebaseConfigured = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY &&
    import.meta.env.VITE_FIREBASE_PROJECT_ID &&
    import.meta.env.VITE_FIREBASE_APP_ID
);

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
};

export const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app, databaseId) : null;
export const functions = app ? getFunctions(app, functionsRegion) : null;

export function isFunctionUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== "object") return true;
  const code = String((err as { code?: unknown }).code || "");
  if (!code) return true;
  return (
    code === "functions/not-found" ||
    code === "functions/unavailable" ||
    code === "functions/unimplemented" ||
    code === "functions/internal"
  );
}
