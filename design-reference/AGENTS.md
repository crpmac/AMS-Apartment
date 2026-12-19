<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- **Data layer is separate from screens.** Record types live in `src/data/types.ts`, every change is a pure function `(data, input) => data` in `src/data/actions.ts`, bill maths and validation in `src/data/billing.ts`. Screens only call `useStore().mutate(...)` with those functions. Why: the app will be ported to a desktop shell with SQLite.
- **Storage goes through `StorageAdapter`** (`src/data/storage.ts`, passed to `DataProvider`). Never read or write browser storage anywhere else. Why: swapping in a database must touch one file.
- **No network at runtime.** No server functions, no Lovable Cloud, no CDN assets or remote fonts: images are imported from `src/assets`, fonts are files in `public/fonts`. Why: the app must work fully offline.
- **Printing and PDF go through `useOutput()`** (`src/components/app/output.tsx`), which renders into `#print-root`; print CSS in `src/styles.css` hides everything else.
- Route files export only `Route`; shared components live in `src/components/app`.
