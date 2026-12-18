#!/bin/bash
# In plain words: the app maker. Run it once on your Mac (and again after each update) to get
# a Waypoint app you can double-click, like any other Mac app.
#
#   ./mac/build-mac-app.sh                 builds ~/Applications/Waypoint.app
#   ./mac/build-mac-app.sh /Applications   builds it somewhere else
#
# What it does, step by step:
#   1. builds waypoint.jar (the server and the screens in one file)
#   2. turns Waypoint.applescript into a small Mac app with a Dock icon
#   3. puts the jar, the start/stop script and the icon inside that app
#   4. signs it for this Mac only, so macOS agrees to open it
#
# Your data is not inside the app. It stays in ~/Waypoint/data, so rebuilding the app is always safe.

set -euo pipefail

if [ "$(uname)" != "Darwin" ]; then
  echo "This script makes a macOS app, so it only runs on a Mac." >&2
  exit 1
fi

REPO="$(cd "$(dirname "$0")/.." && pwd)"
MAC_DIR="$REPO/mac"
DEST_DIR="${1:-$HOME/Applications}"
APP="$DEST_DIR/Waypoint.app"
RES="$APP/Contents/Resources"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# Running copies would keep the old jar open; ask the user to quit first.
if pgrep -f "$RES/waypoint.jar" >/dev/null 2>&1; then
  echo "Waypoint is running from the app. Quit it first (right-click the Dock icon, Quit)." >&2
  exit 1
fi

echo "1/4  Building waypoint.jar (the first build downloads libraries and takes a few minutes)..."
(cd "$REPO" && ./mvnw -B -q -DskipTests package)
JAR="$(ls "$REPO"/target/waypoint-*.jar | grep -v '\.original$' | head -n 1)"

# Remember the Java that just built the app, so the app uses the same one.
if [ -n "${JAVA_HOME:-}" ] && [ -x "$JAVA_HOME/bin/java" ]; then
  JAVA_BIN="$JAVA_HOME/bin/java"
else
  JAVA_BIN="$(/usr/libexec/java_home -v 21+ 2>/dev/null)/bin/java"
  [ -x "$JAVA_BIN" ] || JAVA_BIN="$(command -v java)"
fi

echo "2/4  Making the app..."
mkdir -p "$DEST_DIR"
rm -rf "$APP"
osacompile -s -o "$APP" "$MAC_DIR/Waypoint.applescript"   # -s: stay open, so it keeps a Dock icon

echo "3/4  Putting Waypoint inside the app..."
cp "$JAR" "$RES/waypoint.jar"
cp "$MAC_DIR/waypoint-server.sh" "$RES/waypoint-server.sh"
chmod +x "$RES/waypoint-server.sh"
echo "$JAVA_BIN" >"$RES/java-path.txt"

# The icon: one big picture, shrunk to every size macOS asks for, packed into one .icns file.
ICONSET="$WORK/Waypoint.iconset"
mkdir -p "$ICONSET"
for size in 16 32 128 256 512; do
  sips -z $size $size "$MAC_DIR/waypoint-icon.png" --out "$ICONSET/icon_${size}x${size}.png" >/dev/null
  double=$((size * 2))
  sips -z $double $double "$MAC_DIR/waypoint-icon.png" --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$RES/applet.icns"   # osacompile apps look for applet.icns

# Give the app its own name and id (shown in Activity Monitor and the Dock).
PLIST="$APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleName Waypoint" "$PLIST" 2>/dev/null \
  || /usr/libexec/PlistBuddy -c "Add :CFBundleName string Waypoint" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string app.waypoint.launcher" "$PLIST" 2>/dev/null \
  || /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier app.waypoint.launcher" "$PLIST"

echo "4/4  Signing the app for this Mac..."
# We changed files inside the app, so its signature must be made again. "-" means a local
# signature: enough for your own Mac, no Apple developer account needed.
codesign --force --deep --sign - "$APP"
touch "$APP"   # tells Finder to show the new icon

echo
echo "Done: $APP"
echo "Open it from Finder or Spotlight (Cmd+Space, type Waypoint)."
echo "Tip: right-click the Dock icon, Options, Keep in Dock."
