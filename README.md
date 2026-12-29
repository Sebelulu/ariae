# Ariæ

Private health tracker for iPhone. Health records stay encrypted on the phone. Owned by Zimmer Digital.

## Commands

```sh
npm ci
npm test                 # core logic, database and backup, on Node
npm run typecheck
npx expo start --web     # browser preview, in memory only, invented data only
scripts/ios.sh setup        # once: save the Expo and Apple keys on this machine
scripts/ios.sh release      # build in Expo's cloud and upload to TestFlight
```

Expo Go will not work: it has no SQLCipher, and the app refuses to open without encryption.

## Layout

- `src/core`: schedules, reminders, safety checks, backup format. No phone code, so all of it is tested.
- `src/data`: database schema and all SQL.
- `src/platform`: keys, encryption, lock, notifications, files. `*.web.ts` files are for the preview.
- `src/ui`, `src/app`: greybox parts and screens.
- `modules/backup-exclusion`: Swift module that keeps the database out of iCloud backups.

## Status

Built: first chat, profile, medicines, reminders, daily check-in, history, encrypted storage, encrypted backup and restore.
Not built: weather, charts, reviewed profiles, condition alerts, medicine clash checks, official disease list, patterns.
