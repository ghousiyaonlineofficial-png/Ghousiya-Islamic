# GitHub Actions Se Live Karne Ka Guide (GHOUSIYA ISLAMIC)

Is repo mein **4 alag GitHub Actions workflows** add kiye gaye hain:

1. **Deploy Super Admin Panel** (`.github/workflows/deploy-super-admin.yml`) → `ghousiya-super-admin/`
2. **Deploy Area Admin Panel** (`.github/workflows/deploy-area-admin.yml`) → `ghousiya-area-admin/`
3. **Deploy Firebase Backend** (`.github/workflows/deploy-backend.yml`) → `ghousiya-islamic-backend/` + `firestore.rules`
4. **Build Android App** (`.github/workflows/build-android.yml`) → `app-debug.apk` artifact

## Step 1: Firebase Console Mein 2 Alag Hosting Sites Banayein
**Firebase Console → Hosting → Add another site**:
- Site 1 (e.g. `ghousiya-super-admin-live`) → **Super Admin Panel** ke liye
- Site 2 (e.g. `ghousiya-area-admin-live`) → **Area Admin Panel** ke liye

## Step 2: GitHub Repository Secrets Add Karein
**GitHub Repo → Settings → Secrets and variables → Actions → New repository secret**:

| Secret Name | Value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Firebase Console → Project Settings → Service accounts → **Generate new private key** (poori JSON file ka content). **Zaroori:** Google Cloud Console → **IAM & Admin → IAM** mein is service account email ko **Firebase Admin** (`Firebase Admin`) aur **Service Account User** (`Service Account User`) roles dein taaki `403 permission` error na aaye. |
| `VITE_FIREBASE_API_KEY` | Firebase Console → Project Settings → General → Web App config → `apiKey` |
| `VITE_FIREBASE_APP_ID` | Firebase Console → Project Settings → General → Web App config → `appId` |
| `SUPER_ADMIN_HOSTING_SITE` | Super Admin wali Hosting Site ka exact ID |
| `AREA_ADMIN_HOSTING_SITE` | Area Admin wali Hosting Site ka exact ID |

Optional secrets (agar default change karna ho):
- `VITE_FIREBASE_PROJECT_ID` (default: `gen-lang-client-0636850362`)
- `VITE_FIREBASE_AUTH_DOMAIN` (default: `gen-lang-client-0636850362.firebaseapp.com`)
- `VITE_FIREBASE_DATABASE_ID` (default: `ai-studio-android-ghousiya-aca9c3a3-7865-4f1a-9487-487f7dcd47ec`)
- `VITE_FIREBASE_FUNCTIONS_REGION` (default: `us-central1`)

## Step 3: Live Deploy Run Karein
1. Ye updated files apne GitHub repo ke `main` branch par push karein.
2. GitHub ke **Actions** tab mein jayein.
3. Har workflow ko manually **Run workflow** se chala sakte hain, ya phir future mein `main` branch par push hote hi automatic live deploy ho jayega.
4. **Build Android App** workflow complete hone par APK ko **Artifacts** section se download kar sakte hain.
