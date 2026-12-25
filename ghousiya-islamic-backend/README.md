# Ghousiya Islamic – Shared Backend & Independent Admin Panels

This workspace contains the **Android User Application** (`app/`) plus three completely separated web/backend components connected to the **same central Firebase backend**:

- Firebase Project: `gen-lang-client-0636850362`
- Named Firestore Database: `ai-studio-android-ghousiya-aca9c3a3-7865-4f1a-9487-487f7dcd47ec`
- Authorized Super Admin Email: `ghousiyaonlineofficial@gmail.com`

## 1. Shared Backend (`ghousiya-islamic-backend/`)

Firestore Security Rules (`../firestore.rules`) are already deployed live. To deploy the Cloud Functions and composite indexes:

```bash
cd ghousiya-islamic-backend/functions
npm install
npm run build
cd ..
firebase deploy --only functions,firestore:indexes --project gen-lang-client-0636850362
```

Before inviting Area Admins, enable **Email/Password** sign-in in **Firebase Console → Authentication → Sign-in method**. Keep public registration disabled in client apps.

### Provision Initial Super Admin (One-Time)

Never hardcode a Super Admin password. Run the trusted provisioning script once to assign the `super_admin` custom claim, create `/admins/{uid}`, and print a secure one-time password setup link for `ghousiyaonlineofficial@gmail.com`:

```bash
cd ghousiya-islamic-backend/functions
GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json npm run provision:super-admin
```

## 2. Independent Super Admin Panel (`ghousiya-super-admin/`)

Separate codebase, separate **Email & Password** login page with Forgot Password and idle/absolute session expiration (provisioned exclusively via `provision:super-admin` with the `super_admin` custom claim for `ghousiyaonlineofficial@gmail.com`):

```bash
cd ghousiya-super-admin
cp .env.example .env.local
# Fill in VITE_FIREBASE_API_KEY and VITE_FIREBASE_APP_ID from Firebase Console
npm install
npm run dev       # http://localhost:5173
npm run build     # deploy dist/ to its own Firebase Hosting site or web host
```

## 3. Independent Area Admin Panel (`ghousiya-area-admin/`)

Separate codebase, separate Email/Password login page (no public registration), strictly scoped to each admin's assigned `areaId` and live permission flags (`canApproveMasjids`, `canApproveTimings`, `canManageRamadan`):

```bash
cd ghousiya-area-admin
cp .env.example .env.local
# Fill in VITE_FIREBASE_API_KEY and VITE_FIREBASE_APP_ID from Firebase Console
npm install
npm run dev       # http://localhost:5174
npm run build     # deploy dist/ to a separate Firebase Hosting site or web host
```
