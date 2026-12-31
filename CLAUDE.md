# Move

Personal training app (one user). Read `docs/superpowers/specs/2026-12-11-move-design.md` (the spec) and
`docs/superpowers/plans/` (build plans). Expo-specific guidance is in `AGENTS.md`.

- Check work with `npm run typecheck`, `npm run lint` and `npm test`.
- Routes live in `src/app/` (Expo Router). Pure, tested logic goes in `src/lib/`; UI in `src/components/<object>/`.
- **Pushing to `main` deploys to production, both Vercel (the website) and Convex (functions and schema).** There is no
  separate deploy step: don't tell Steve to run `npx convex deploy`, or say Convex might not have updated. Run the checks
  before pushing to `main`. The same push builds the Android APK (below).
- Convex has one deployment. After initial setup don't run `npx convex dev` against it casually, and run
  `npx convex export` before any migration that rewrites data.
- Every Convex query/mutation uses `ownerQuery` / `ownerMutation` from `convex/lib/owner.ts`.
- Agents use Move over MCP (`convex/mcp.ts`, sign-in in `convex/oauth.ts`). When you add or change something the user can
  do, give `convex/lib/mcpTools.ts` the matching tool: it calls the same owner functions, plus the checks the UI implies.
- Motion is a requirement, not polish: use `src/motion.ts`, respect reduce-motion, never delay a tap.
- Android-only APIs go through `src/platform.ts`, which no-ops on the web.
- Don't give two files in `src/` names that differ only by case: Windows resolves the wrong one.
- Pushing to main builds the APK (`.github/workflows/android.yml`) and replaces the one on the `android-latest` GitHub
  release, which is how APKs reach the phone. A local build is only a fallback.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

`node_modules/convex/docs/index.md` lists every page.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
