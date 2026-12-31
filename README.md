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

## Connect an agent (MCP)

Claude or any other MCP client can read and change everything in Move. The address is
`https://<your-deployment>.convex.site/mcp`; the app shows it on Home → Agents.

- claude.ai, desktop and phone: Settings → Connectors → Add custom connector, and paste the address.
- Claude Code: `claude mcp add --transport http move <address>`, then `/mcp` to sign in.

It sends you to `/connect` on the website, signed in as the owner, to allow it. Home → Agents lists what's connected and
disconnects it at once. Nothing extra to set up: it uses the `SITE_URL`, `ALLOWED_EMAIL` and sign-in key from above.

The tools are in `convex/lib/mcpTools.ts`, the protocol in `convex/mcp.ts` and signing in in `convex/oauth.ts`.

## Android APK

Every push to main (except docs-only ones) builds the APK in GitHub Actions (`.github/workflows/android.yml`, no EAS).
On the phone, open https://github.com/steebus/move/releases/download/android-latest/app-release.apk to get the latest.
The link is public, like the repo. To rebuild without a push: `gh workflow run android.yml`.

### Local build (fallback)

```sh
npx expo prebuild -p android --clean
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

On Windows the native build can fail with "Filename longer than 260 characters". Enable long paths
(`LongPathsEnabled`), install a newer CMake (4.x) from Android Studio's SDK Manager, and point the build at it in
`android/local.properties`, e.g. `cmake.dir=C\:\\Users\\you\\AppData\\Local\\Android\\Sdk\\cmake\\4.1.2`
(re-add it after `prebuild --clean`). `arm64-v8a` covers modern phones and builds four times faster.

The APK lands in `android/app/build/outputs/apk/release/app-release.apk`. Install it with `adb install -r <apk>` (USB
debugging on) or copy it to the phone and open it. Release builds are signed with the Expo
template's debug keystore, so CI and local builds install over each other. That key is public: only install from the
link above, or switch to your own keystore (which means one uninstall).

`plugins/withHighRefreshRate.js` asks Android for the display's highest refresh rate, so animations run at 120 Hz on
phones that support it.
