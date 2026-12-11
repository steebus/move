#!/bin/sh
# Vercel build. With CONVEX_DEPLOY_KEY set, deploys Convex and builds against it; without, just builds the web app
# (useful for the very first deploy, to get the Vercel URL before Convex is set up).
set -e
if [ -n "$CONVEX_DEPLOY_KEY" ]; then
  npx convex deploy --cmd 'npx expo export -p web' --cmd-url-env-var-name EXPO_PUBLIC_CONVEX_URL
else
  npx expo export -p web
fi
