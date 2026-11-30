# Neup Site Manager

Expo Router app for managing Neup sites, teams and members, blog articles, redirects, and job postings.

## Start

```sh
cd @expoapp
npm install
npm start
```

The `start` script runs `setup.sh` first. That installs the shared Neup Expo modules and generates the shared authentication route. Sign in through Neup, then enter the HTTPS URL for the Neup site API in Settings.

## Native device builds

```sh
npm run android
npm run ios
```

Use `npm run build:android` or `npm run build:ios` for production builds. `build:android.apk` also needs the Android signing credentials in `credentials.json`; that file is intentionally excluded from source control.

All write operations are scoped to the selected site and require owner or admin access. The app uses existing bridge endpoints where available and adds site creation/update, article mutations, redirect CRUD, and team board ordering endpoints where those were missing.
