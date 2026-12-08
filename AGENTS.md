# AGENTS.md

- Do not rewrite published git history on the deployed branch — no force pushing, rebasing, amending, or squashing commits that are already pushed. It can cost the project its history.
- Keep the deployed branch in a working state; it is the branch the live site is built from.

## What the managed platform handles

- **Database schema.** Do not add or edit files under `supabase/migrations/` or `drizzle/` by hand. Ask for the schema change through the project's managed migration flow.
- **Generated files.** Do not edit a file whose header says it is automatically generated.
- **Model calls and API keys.** Keep model calls on the managed gateway and keep API keys out of browser code.
- **Secrets.** Use the project's secret storage. Never put secret values in the repo.
- **Connectors.** Enabled connectors provide their own credentials; do not hand-roll provider token refresh.

## Project rules

- Accounts, profiles, invitations, and shared calendar data use the managed backend through the generated browser client and row-level security, so the GitHub Pages build can remain static.
- Public landing, authentication, invitation, and recovery routes stay top-level; personal onboarding and the shared calendar live under the integration-managed authenticated layout.
- Public repository exports omit editor-only guidance and optional error telemetry; required generated integrations and build dependencies remain intact to preserve authentication and deployment.
- GitHub Pages renders routed content client-side after hydration because its shared static fallback cannot match every deep-link page; keep metadata prerendered for link previews.
