# AMS Apartment

AMS Apartment is an offline rent and utility billing app for a small apartment landlord. It keeps records on this computer and includes units, tenants, bills, expenses, reports, settings, printing, and PDF output.

## Status

The Windows v1.0.0 installer has been built and is in the `release/` folder.

## Local data

The Electron app stores its data in a standard SQLite file at
`app.getPath("userData")/data/ams-apartment.sqlite`. On first launch, if the
database is empty and the older browser storage contains AMS Apartment data,
that data is imported once and the browser copy is left intact.

## Backups and restore

Backups are manual JSON files saved through the Windows Save dialog. Restore
checks the backup format and checksum, asks before replacing records, and keeps
the current password. Before a restore, Electron writes a safety copy of the
current data under `data/before-restore/` beside the SQLite file and retains
the three newest copies.

## Run the app

```powershell
npm install
npm run dev
```

## Desktop development

Run the Electron desktop shell with:

```powershell
npm run electron:dev
```

Build the unpacked Windows app with `npm run electron:pack`. Build the installer
with:

```powershell
npm run electron:build
```

The installer is written to
`release/AMS-Apartment-Setup-1.0.0.exe` (the version in the file name follows
`package.json`). It is not code signed, so Windows SmartScreen may show an
"unknown publisher" warning. Choose **More info**, then **Run anyway** if you
trust the installer.

## Folder structure

- `src/` — React screens, shared components, data layer, styles, and tests
- `public/` — local icons and fonts
- `electron/` — desktop main and preload processes
- `build/` — Windows installer icon and resources
- `docs/` — project documentation
- `design-reference/` — original design reference
