# GitHub Actions Se Live Karne Ka Guide (GHOUSIYA ISLAMIC — Free Spark Plan Ready)

Ye poora system **100% Free Firebase Spark Plan** par kaam karta hai — **debit card / Blaze plan ki zaroorat nahi hai**.

Is repo mein **5 alag GitHub Actions workflows** add kiye gaye hain:

1. **Deploy Super Admin Panel** (`.github/workflows/deploy-super-admin.yml`) → `ghousiya-super-admin/`
2. **Deploy Area Admin Panel** (`.github/workflows/deploy-area-admin.yml`) → `ghousiya-area-admin/`
3. **Deploy Public Web App** (`.github/workflows/deploy-web-app.yml`) → `ghousiya-web-app/`
4. **Deploy Firebase Backend** (`.github/workflows/deploy-backend.yml`) → Firestore Security Rules & Indexes (`--only firestore`, Spark Plan compatible; optional Cloud Functions sirf manual Blaze option par)
5. **Build Android App** (`.github/workflows/build-android.yml`) → `app-debug.apk` artifact

## Step 1: Firebase Console Setup (Free Spark Plan)
1. **Authentication → Sign-in method**: **Email/Password** aur **Google** dono enable karein.
2. **Authentication → Settings → Authorized domains**: apni teeno `*.web.app` hosting domains add karein (Google Sign-In ke liye zaroori hai).
3. **Authentication → Users → Add user**: `ghousiyaonlineofficial@gmail.com` aur password add karein.
   - Pehli dafa Super Admin Panel par sign in karte hi verification email aayegi — link par click karke email verify karein aur dobara sign in karein.
4. **Hosting**: 3 alag Hosting sites create/confirm karein (Free Spark Plan par multiple sites allowed hain):
   - Super Admin Panel (`gen-lang-client-0636850362` → `https://gen-lang-client-0636850362.web.app`)
   - Area Admin Panel (`ghousiya-area-admin-786` → `https://ghousiya-area-admin-786.web.app`)
   - Public Web App (`ghousiyaislamic` → `https://ghousiyaislamic.web.app`)

## Step 2: GitHub Repository Secrets
**GitHub Repo → Settings → Secrets and variables → Actions**:

| Secret Name | Value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Service Account JSON (Google Cloud IAM par **Editor**, **Firebase Admin**, **Service Account User** roles ke saath) |
| `VITE_FIREBASE_API_KEY` | Firebase Web App `apiKey` |
| `VITE_FIREBASE_APP_ID` | Firebase Web App `appId` |
| `SUPER_ADMIN_HOSTING_SITE` | Super Admin Hosting Site ID (`gen-lang-client-0636850362`) |
| `AREA_ADMIN_HOSTING_SITE` | Area Admin Hosting Site ID (`ghousiya-area-admin-786`) |
| `WEB_APP_HOSTING_SITE` | *(Optional, default `ghousiyaislamic`)* Public Web App Hosting Site ID (`ghousiyaislamic`) |
| `GOOGLE_SERVICES_JSON` | *(Android APK ke liye)* `app/google-services.json` file ka poora JSON content (agar GitHub push par file skip ho jaye to is secret se APK mein Firebase & Google Sign-In chalega) |

## Step 3: Live Deploy Run Karein
1. Ye updated files apne GitHub repo ke `main` branch par push karein.
2. GitHub ke **Actions** tab mein jayein aur workflows run karein (ya push hote hi auto-deploy ho jayega).
3. Future mein agar Blaze plan on karna ho to **Deploy Firebase Backend → Run workflow → `Deploy Cloud Functions`** checkbox check karein.
4. **Build Android App** workflow complete hone par APK **Artifacts** section se download karein, GitHub Releases ya HTTPS host par upload karein, aur uska download link Super Admin → Branding & Links mein paste karein.
