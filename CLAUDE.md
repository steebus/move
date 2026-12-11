# Move

Personal training app (one user). Read `docs/superpowers/specs/2026-12-11-move-design.md` (the spec) and
`docs/superpowers/plans/` (build plans). Expo-specific guidance is in `AGENTS.md`.

- Check work with `npm run typecheck`, `npm run lint` and `npm test`.
- Routes live in `src/app/` (Expo Router). Pure, tested logic goes in `src/lib/`; UI in `src/components/<object>/`.
- Convex has one deployment. After initial setup don't run `npx convex dev` against it casually, and run
  `npx convex export` before any migration that rewrites data.
- Every Convex query/mutation uses `ownerQuery` / `ownerMutation` from `convex/lib/owner.ts`.
- Motion is a requirement, not polish: use `src/motion.ts`, respect reduce-motion, never delay a tap.
- Android-only APIs go through `src/platform.ts`, which no-ops on the web.
- Don't give two files in `src/` names that differ only by case: Windows resolves the wrong one.
