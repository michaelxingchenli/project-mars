#!/bin/bash
# Balance check: a simple bot plays full games. Usage: bash all.sh ["calm standard harsh lazy"]
cd "$(dirname "$0")" || exit 1
O=$(mktemp -d)
for l in ${1:-calm standard harsh lazy}; do for r in "1 3" "4 6" "7 9"; do node bot.js $l $r > "$O/$l-${r% *}.txt" 2>&1 & done; done
wait
cat "$O"/*.txt
rm -r "$O"
