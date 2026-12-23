# DevSync AI — Mobile App Guide (Android & iOS)

DevSync AI ships with **two mobile app options**:

## Option 1: Install as a Mobile App (PWA — Instant, Android & iOS)
1. **Live HTTPS URL (Recommended):** Once deployed on Vercel (`https://devsync-ai-*.vercel.app`):
   - **Android (Chrome):** Open the URL → tap **⋮ → Install app** (or tap **Install App** in the top bar).
   - **iPhone / iPad (Safari):** Open the URL → tap **Share** → **Add to Home Screen**.
2. **Test on Your Phone Right Now (Same Wi-Fi):**
   - Start the backend bound to `0.0.0.0`:
     ```powershell
     cd backend
     .\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
     ```
   - Open `http://<YOUR-PC-LAN-IP>:8000` on your phone (e.g. `http://10.186.70.33:8000`).

## Option 2: Native Android APK (Capacitor)
The frontend includes `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, and `frontend/capacitor.config.ts` (`appId: "com.devsync.ai"`).

### A. Automatic Cloud Build (No Android Studio Needed!)
Every push touching `frontend/` triggers `.github/workflows/android-apk.yml` on GitHub Actions:
1. *(Important)* In GitHub repo **Settings → Secrets and variables → Actions → Variables**, add:
   - `VITE_API_URL` = your deployed backend HTTPS URL (e.g. `https://devsync-ai.vercel.app`).
2. Go to the **Actions** tab → **Build Android APK** → download **`DevSync-AI-Android-APK`** (`app-debug.apk`).
3. Transfer & install `app-debug.apk` on your Android phone.

### B. Local Build (Android Studio)
```powershell
cd frontend
npm run build
npx cap sync android
npx cap open android
```
Then click **Build → Build Bundle(s) / APK(s) → Build APK(s)** in Android Studio.
