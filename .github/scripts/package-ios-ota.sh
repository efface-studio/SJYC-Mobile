#!/usr/bin/env bash
set -euo pipefail
: "${RUNNER_TEMP:?}" "${GITHUB_SHA:?}" "${OTA_PUBLIC_CERTIFICATE:?}"
stage=$(mktemp -d "$RUNNER_TEMP/ios-ota.XXXXXX")
trap 'rm -rf "$stage"' EXIT
# Build 3 shipped before the CI-only npm changes in the November 30 release.
# Use precisely the reviewed substitutions, and only while those files are unchanged.
store=a2be16b65af9cba0e27b59740dbfb46951075735
compatible=f5d059a7453e694dd3fc6192b094f9841160a599
runtime=bbe8c557142a72c486265c8fd747f4ec73864290
files=(package.json package-lock.json modules/sjyc-store/android/build.gradle)
git merge-base --is-ancestor "$compatible" "$GITHUB_SHA"
git diff --quiet "$compatible" "$GITHUB_SHA" -- "${files[@]}" || {
  echo '스토어 빌드 3과 의존성 구성이 달라 iOS OTA를 중단합니다.' >&2; exit 1;
}
git archive "$GITHUB_SHA" | tar -xf - -C "$stage"
for file in "${files[@]}"; do git show "$store:$file" > "$stage/$file"; done
cd "$stage"
npm ci --include=dev --no-audit --no-fund
export APP_FLAVOR=user NODE_ENV=production SJYC_OTA_CHANNEL=production EXPO_NO_TELEMETRY=1
export EXPO_PUBLIC_API_MODE=http EXPO_PUBLIC_API_BASE_URL=https://sjyc.efface.dev/api/v1
export SJYC_OTA_CERTIFICATE="$RUNNER_TEMP/ota-public.pem"
printf '%s\n' "$OTA_PUBLIC_CERTIFICATE" > "$SJYC_OTA_CERTIFICATE"
./node_modules/.bin/expo-updates runtimeversion:resolve --platform ios > "$stage/runtime.json"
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
