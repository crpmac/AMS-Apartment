# AMS Apartment

AMS Apartment is an offline rent and utility billing app for a small apartment landlord. It keeps records on this computer and includes units, tenants, bills, expenses, reports, settings, printing, and PDF output.

## Status

The Windows installer is the remaining release step and has not been built yet.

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

The `npm run electron:pack` and `npm run electron:build` packaging scripts are configured but reserved for the final build task.

## Folder structure

- `src/` — React screens, shared components, data layer, styles, and tests
- `public/` — local icons and fonts
- `electron/` — desktop main and preload processes
- `build/` — Windows installer icon and resources
- `docs/` — project documentation
- `design-reference/` — original design reference
