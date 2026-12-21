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

- Public catalogue reads use the browser Supabase client in `src/lib/products.queries.ts` (loader `ensureQueryData` + `useSuspenseQuery`); filters, search and paging run in the database. Why: the client is SSR-safe and RLS allows public reads.
- Admin writes go through the browser client and are enforced by RLS with `has_role(uid, 'admin')`; the UI check is cosmetic. Why: no privileged server code needed. The first account created becomes admin (trigger `assign_first_admin`).
- Product photos live in the private `product-images` bucket and are served by `/api/public/product-image/*`. Why: the workspace blocks public buckets. Store image references as that path, an https URL, or a Lovable asset path.
- Category and platform lists live in `src/lib/catalog.ts` and are mirrored by CHECK constraints on `products`; change both together.
- The contact form stores via `supabaseAdmin` in `src/lib/contact.functions.ts`, then calls `notifyOwner`. Why: visitors must never read or write the table directly.
