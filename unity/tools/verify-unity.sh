#!/usr/bin/env bash
# Re-export Unity data, build the Windows player, and run all Unity checks.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

UNITY_EXE="${UNITY_EXE:-/c/Program Files/Unity/Hub/Editor/6000.7.1f1/Editor/Unity.exe}"
PROJECT="unity/Bearborne"
EXE="$PROJECT/Build/Windows/BearborneSlice.exe"
LOG_DIR="${TMPDIR:-/tmp}/bearborne-verify"
rm -rf "$LOG_DIR"
mkdir -p "$LOG_DIR/selftest/shots" "$LOG_DIR/playtest"

bun unity/tools/export-slice-data.js --check

if [ ! -x "$UNITY_EXE" ] && [ ! -f "$UNITY_EXE" ]; then
  echo "Unity editor not found: $UNITY_EXE" >&2
  exit 1
fi
"$UNITY_EXE" -batchmode -nographics -quit -projectPath "$PROJECT" \
  -executeMethod Bearborne.EditorTools.BearborneBuild.BuildWindows \
  -logFile "$LOG_DIR/build.log"

ROOT_WIN="$(cygpath -m "$LOG_DIR/playtest" 2>/dev/null || echo "$LOG_DIR/playtest")"
TEST_WIN="$(cygpath -m "$LOG_DIR/selftest" 2>/dev/null || echo "$LOG_DIR/selftest")"

"$EXE" -batchmode -nographics -selfTest "$TEST_WIN/result.json" \
  -screenshotDir "$TEST_WIN/shots" -logFile "$TEST_WIN/selftest.log"
grep -q '"failedCount": 0' "$LOG_DIR/selftest/result.json"

"$EXE" -batchmode -nographics -playtest "$ROOT_WIN" -logFile "$ROOT_WIN/phase1.log"
"$EXE" -batchmode -nographics -playtest "$ROOT_WIN" -continue -logFile "$ROOT_WIN/phase2.log"
grep -q '"failed": 0' "$LOG_DIR/playtest/phase1-report.json"
grep -q '"failed": 0' "$LOG_DIR/playtest/phase2-report.json"

SHOTS_WIN="$(cygpath -m "$LOG_DIR/playtest/shots" 2>/dev/null || echo "$LOG_DIR/playtest/shots")"
bun tools/unity-shot-compare.js --unity "$SHOTS_WIN"

echo "Unity checks passed. Reports are in $LOG_DIR"
