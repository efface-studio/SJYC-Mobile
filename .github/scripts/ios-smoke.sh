#!/usr/bin/env bash
set -euo pipefail
pod install --project-directory=ios
workspaces=(ios/*.xcworkspace)
workspace=${workspaces[0]}
scheme=$(basename "$workspace" .xcworkspace)
device=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
devices = json.load(sys.stdin)["devices"]
print(next(d["udid"] for runtime, group in devices.items() if ".iOS-" in runtime for d in group if d["name"].startswith("iPhone")))
')
build_dir="$RUNNER_TEMP/sjyc-ios"
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device" -b
xcodebuild -quiet -workspace "$workspace" -scheme "$scheme" -configuration Release \
  -destination "platform=iOS Simulator,id=$device" -derivedDataPath "$build_dir" CODE_SIGNING_ALLOWED=NO build
apps=("$build_dir"/Build/Products/Release-iphonesimulator/*.app)
app=${apps[0]}
bundle_id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
expected=dev.efface.sjyc
if [[ "$APP_FLAVOR" == admin ]]; then expected+=.admin; fi
test "$bundle_id" = "$expected"
xcrun simctl install "$device" "$app"
launch=$(xcrun simctl launch "$device" "$bundle_id")
pid=${launch##*: }
[[ "$pid" =~ ^[0-9]+$ ]]
sleep 8
xcrun simctl spawn "$device" launchctl list | awk -v pid="$pid" '$1 == pid {found=1} END {exit !found}'
