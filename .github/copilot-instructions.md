# Project instructions

- After every completed task, run `git add -A`, then `git commit -m "<message>"`, then `git push`. Never force push or rewrite history.
- Commit messages are short plain phrases such as `set up project` or `add unit form`. No colons, parentheses, prefixes like `feat` or `fix`, or long sentences.
- Use npm, not bun or yarn. Use Windows PowerShell syntax in the shell.
- No network at runtime. No CDN assets, remote fonts, or server functions.
- Keep the data layer separate from screens, as described below.

## Project rules

- **Data layer is separate from screens.** Record types live in `src/data/types.ts`, every change is a pure function `(data, input) => data` in `src/data/actions.ts`, bill maths and validation in `src/data/billing.ts`. Screens only call `useStore().mutate(...)` with those functions. Why: the app will be ported to a desktop shell with SQLite.
- **Storage goes through `StorageAdapter`** (`src/data/storage.ts`, passed to `DataProvider`). Never read or write browser storage anywhere else. Why: swapping in a database must touch one file.
- **No network at runtime.** No server functions, no Lovable Cloud, no CDN assets or remote fonts: images are imported from `src/assets`, fonts are files in `public/fonts`. Why: the app must work fully offline.
- **Printing and PDF go through `useOutput()`** (`src/components/app/output.tsx`), which renders into `#print-root`; print CSS in `src/styles.css` hides everything else.
- Route files export only `Route`; shared components live in `src/components/app`.
