# Apply workers: paused 2026-10-29

## What was on

Three launchd agents ran `apply.mjs` with KeepAlive. A watchdog restarted each one:

- `dev.williamjin.internships-apply-0`
- `dev.williamjin.internships-apply-1`
- `dev.williamjin.internships-apply-2`

They ran from `~/.local/share/internships-poll`.

In the week 10-22 to 10-29 they made 1,537 `workday-apply` runs. 1,243 failed (81%).
Most failures stopped at the Workday sign-in.
On 10-29 they made 46 runs, and all 46 failed.

## How it was turned off

1. `launchctl disable gui/$UID/<label>` for each label. This holds across login and reboot.
2. `launchctl bootout gui/$UID/<label>`. This stopped the workers and their watchdogs.
3. The flag file `~/.local/share/internships/apply.paused`, which holds the pause time.
   `install.sh` skips the apply agents while the flag is there.
   Without the flag, a re-install would start them again.

Only apply is off. Poll, prepare, draft and mail still run.

## Toggle

```
./apply-toggle.sh status   # flag, launchd state, running workers
./apply-toggle.sh off      # disable, stop, set the flag
./apply-toggle.sh on       # clear the flag, enable, start
```

Fix the Workday sign-in before you turn apply on again.
Otherwise each ready row fails again.
