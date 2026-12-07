# מתי פנוי?

לוח זמינות משותף לשני בתים. כל משתתף נרשם, ממלא את הזמינות האישית לשבועיים ומצטרף ללוח באמצעות הזמנה אישית.

## Development

Requires Node.js 22 and Bun.

```sh
bun install --frozen-lockfile
bun run dev
```

## Deployment

Pushes to `main` publish automatically to [the website](https://sivanrab-eng.github.io/home-calendar/) using GitHub Actions. Accounts and calendar data use the configured cloud authentication and data service; private credentials must never be committed.

```sh
bun run test
GITHUB_PAGES=true bun run build
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
