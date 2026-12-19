# AMS Apartment

AMS Apartment is an offline rent and utility billing app for a small apartment landlord. It keeps records on this computer and includes units, tenants, bills, expenses, reports, settings, printing, and PDF output.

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
