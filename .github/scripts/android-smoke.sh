#!/usr/bin/env bash
set -euo pipefail
application=studio.efface.sjyc
if [[ "$APP_FLAVOR" == admin ]]; then application+=.admin; fi
adb install android/app/build/outputs/apk/release/app-release.apk
result=$(adb shell am start -W -n "$application/.MainActivity" | tr -d '\r')
printf '%s\n' "$result"
grep -qx 'Status: ok' <<<"$result"
sleep 8
adb shell pidof "$application" >/dev/null
