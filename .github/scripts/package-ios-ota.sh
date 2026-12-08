#!/usr/bin/env bash
set -euo pipefail
: "${RUNNER_TEMP:?}" "${GITHUB_SHA:?}" "${OTA_PUBLIC_CERTIFICATE:?}"
stage=$(mktemp -d "$RUNNER_TEMP/ios-ota.XXXXXX")
trap 'rm -rf "$stage"' EXIT
# Use exactly the dependency tree from the merged commit. Build 3 predates three
# development-only npm command changes, the sole difference in its iOS fingerprint.
runtime=bbe8c557142a72c486265c8fd747f4ec73864290
git archive "$GITHUB_SHA" | tar -xf - -C "$stage"
cd "$stage"
npm ci --include=dev --no-audit --no-fund
export APP_FLAVOR=user NODE_ENV=production SJYC_OTA_CHANNEL=production EXPO_NO_TELEMETRY=1
export EXPO_PUBLIC_API_MODE=http EXPO_PUBLIC_API_BASE_URL=https://sjyc.efface.dev/api/v1
export SJYC_OTA_CERTIFICATE="$RUNNER_TEMP/ota-public.pem"
printf '%s\n' "$OTA_PUBLIC_CERTIFICATE" > "$SJYC_OTA_CERTIFICATE"
cp package.json "$RUNNER_TEMP/current-ios-package.json"
node --input-type=module <<'JS'
import fs from 'node:fs';
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
if (pkg.scripts.doctor === 'expo-doctor') pkg.scripts.doctor = 'npx --yes expo-doctor';
if (pkg.scripts.lint === 'eslint .') delete pkg.scripts.lint;
if (pkg.scripts.test === 'node --test tests/*.test.mjs') delete pkg.scripts.test;
fs.writeFileSync('package.json', JSON.stringify(pkg));
JS
./node_modules/.bin/expo-updates runtimeversion:resolve --platform ios > "$stage/runtime.json"
mv "$RUNNER_TEMP/current-ios-package.json" package.json
actual=$(node -p "require('./runtime.json').runtimeVersion")
if [[ "$actual" != "$runtime" ]]; then
  echo "설치본과 다른 iOS 런타임입니다. 스토어 빌드가 필요합니다 ($actual)." >&2; exit 1
fi
out="$stage/dist/user-ios"
./node_modules/.bin/expo export --platform ios --output-dir "$out" --max-workers 2
./node_modules/.bin/expo config --type public --json > "$out/config.json"
printf '%s\n' "$actual" > "$out/runtime"
printf '%s\n' "$GITHUB_SHA" > "$out/deployment-sha"
COPYFILE_DISABLE=1 tar -czf "$RUNNER_TEMP/production.tgz" -C "$out" .
