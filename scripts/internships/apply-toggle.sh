#!/usr/bin/env bash
# alias: toggle.sh apply on|off|status
exec "$(dirname "$0")/toggle.sh" apply "${1:-status}"
