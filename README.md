# Move

Personal training app: block-based workouts (straight sets, supersets, circuits, Tabata), a live coach, logging and a
muscle heatmap. Expo (web + Android) with a Convex backend. Design: `docs/superpowers/specs/2026-12-11-move-design.md`.

## Develop

```sh
npm install
npm run web          # Expo web dev server
npm run typecheck && npm run lint && npm test
```

## One-time setup (Convex + Google sign-in)

1. `npx convex dev --once`: log in and create the project. This writes `.env.local` with `EXPO_PUBLIC_CONVEX_URL`.
2. `npx @convex-dev/auth`: sets the JWT keys on the deployment.
3. Create a Google OAuth client (Web application). Authorised redirect URI:
   `https://<your-deployment>.convex.site/api/auth/callback/google`.
4. Set the deployment's environment:
   ```sh
   npx convex env set AUTH_GOOGLE_ID <client id>
   npx convex env set AUTH_GOOGLE_SECRET <client secret>
   npx convex env set SITE_URL https://<your-vercel-url>
   npx convex env set ALLOWED_EMAIL <your google email>
   ```
5. Seed the starter exercises once: `npx convex run seed:seedExercises`.

## Web (Vercel)

`vercel.json` runs `scripts/vercel-build.sh`. Add `CONVEX_DEPLOY_KEY` (Convex dashboard → Settings → Deploy keys) in
the Vercel project's environment variables, scoped to **Production only**, so each production build deploys Convex too
(there is one Convex deployment, so a preview build must not deploy to it). Without it the build still produces the
site, but it can't reach a backend.

## Android APK (local build, no EAS)

```sh
npx expo prebuild -p android --clean
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

On Windows the native build can fail with "Filename longer than 260 characters". Enable long paths
(`LongPathsEnabled`), install a newer CMake (4.x) from Android Studio's SDK Manager, and point the build at it in
`android/local.properties`, e.g. `cmake.dir=C\:\\Users\\you\\AppData\\Local\\Android\\Sdk\\cmake\\4.1.2`
(re-add it after `prebuild --clean`). `arm64-v8a` covers modern phones and builds four times faster.

The APK lands in `android/app/build/outputs/apk/release/app-release.apk`. Copy it to `H:\My Drive\_PROJECTS\Move\` (replacing the old one): Google Drive is the ad hoc way it gets to the phone. Install it with `adb install -r <apk>` (USB
debugging on) or copy it to the phone and open it. Release builds are signed with the local debug keystore, which is
fine for sideloading; reinstalls must come from the same machine (or switch to your own keystore).

`plugins/withHighRefreshRate.js` asks Android for the display's highest refresh rate, so animations run at 120 Hz on
phones that support it.
