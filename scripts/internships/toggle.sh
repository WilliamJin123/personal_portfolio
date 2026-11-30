#!/usr/bin/env bash
# toggle.sh <group> on|off|status. Groups: apply (apply-0..2), poll (poll, prepare, draft), mail, all.
# off: disable (holds across login and reboot), stop, flag file <group>.paused so install.sh skips them.
set -euo pipefail
u=$(id -u); state=$HOME/.local/share/internships; p=dev.williamjin.internships
declare -a groups
case ${1:-} in
  apply|poll|mail) groups=("$1") ;;
  all) groups=(apply poll mail) ;;
  *) echo "usage: $0 apply|poll|mail|all on|off|status" >&2; exit 2 ;;
esac
labels() { case $1 in
  apply) echo $p-apply-0 $p-apply-1 $p-apply-2 ;;
  poll) echo $p-poll $p-prepare $p-draft ;;
  mail) echo $p-mail ;; esac; }
for g in "${groups[@]}"; do
  flag=$state/$g.paused
  case ${2:-status} in
    off)
      mkdir -p "$state"; date -u +%FT%TZ > "$flag"
      for l in $(labels $g); do launchctl disable "gui/$u/$l"; launchctl bootout "gui/$u/$l" 2>/dev/null || true; done
      echo "$g off" ;;
    on)
      rm -f "$flag"
      for l in $(labels $g); do
        launchctl enable "gui/$u/$l"
        launchctl bootstrap "gui/$u" "$HOME/Library/LaunchAgents/$l.plist" 2>/dev/null || launchctl kickstart -k "gui/$u/$l"
      done
      echo "$g on" ;;
    status)
      [ -f "$flag" ] && echo "$g: paused since $(cat "$flag")" || echo "$g: on"
      launchctl print-disabled "gui/$u" | grep -E "$(labels $g | tr ' ' '|')" || true ;;
    *) echo "usage: $0 $1 on|off|status" >&2; exit 2 ;;
  esac
done
