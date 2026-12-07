# Engineering rules

- Accounts, profiles, invitations, and shared calendar data use the generated browser client and row-level security so GitHub Pages can remain static.
- Public authentication, invitation, and recovery routes stay top-level; onboarding and calendars stay under the authenticated layout.
- Never edit automatically generated integrations; preserve bearer-token middleware and row-level security.
- Never commit private credentials or rewrite published history.
- Keep required build dependencies; optional editor telemetry is omitted from this public source delivery.
