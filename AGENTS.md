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

- Site content (brand name, menu categories, tools, plans, sample odds) lives in `src/data/site.ts`; pages and the navbar read from it. Why: one place to change menus and copy.
- Shared site pieces (Navbar, Footer, cards) live in `src/components/site/`; the Navbar and Footer wrap `<Outlet />` in `src/routes/__root.tsx`. Why: every page shares one layout.
- Each menu category is its own route file rendering `CategoryPage`; tools share the `/araclar/$slug` route, and a tool with a working page gets a static route file `src/routes/araclar/<slug>.tsx` that overrides it. Why: adding a tool needs only a data entry; working tools need their own URL state.
- Tool logic (filtering, calculations) lives in pure functions in `src/lib/` with tests in `src/test/`; sample datasets live in `src/data/`. Why: rules stay testable apart from the pages.
- Dark is the default theme (`dark` class on `<html>`); UI copy is Turkish. Why: user's brand direction.
