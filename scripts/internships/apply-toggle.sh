#!/usr/bin/env bash
# apply-toggle.sh on|off|status: the three apply workers (dev.williamjin.internships-apply-0..2).
# off: disable (holds across login and reboot), stop, flag file so install.sh skips them.
# Other agents (poll, prepare, draft, mail) are untouched.
set -euo pipefail
u=$(id -u); flag=$HOME/.local/share/internships/apply.paused
labels=(dev.williamjin.internships-apply-0 dev.williamjin.internships-apply-1 dev.williamjin.internships-apply-2)
case ${1:-status} in
  off)
    mkdir -p "$(dirname "$flag")"; date -u +%FT%TZ > "$flag"
    for l in "${labels[@]}"; do launchctl disable "gui/$u/$l"; launchctl bootout "gui/$u/$l" 2>/dev/null || true; done
    echo "apply off" ;;
  on)
    rm -f "$flag"
    for l in "${labels[@]}"; do
      launchctl enable "gui/$u/$l"
      launchctl bootstrap "gui/$u" "$HOME/Library/LaunchAgents/$l.plist" 2>/dev/null || launchctl kickstart -k "gui/$u/$l"
    done
    echo "apply on" ;;
  status)
    [ -f "$flag" ] && echo "flag: paused since $(cat "$flag")" || echo "flag: none"
    launchctl print-disabled "gui/$u" | grep internships-apply || true
    echo "running: $(pgrep -f 'node apply.mjs' | wc -l | tr -d ' ') apply.mjs" ;;
  *) echo "usage: $0 on|off|status" >&2; exit 2 ;;
esac
