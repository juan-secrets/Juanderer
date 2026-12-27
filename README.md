# Juanderer

A virtual tabletop for role-playing games: characters, maps, monsters, dice and combat, synced across two screens.

## Stack

- Frontend: React + TypeScript (Vite)
- Backend: Node.js + TypeScript, microservices behind a gateway
- Database: PostgreSQL
- Mobile: React Native + TypeScript (Expo), for Android

## Structure

```
juanderer/
├── package.json              # runs everything with `npm run dev`
├── frontend/                 # React app
│   └── src/
│       ├── App.tsx           # routes, with the header and footer around them
│       ├── in-app-links.ts   # plain <a href="/..."> links followed without reloading
│       ├── api/client.ts     # calls /api/*, renews the session when it expires
│       ├── auth/             # who is signed in: AuthProvider + useAuth()
│       ├── campaigns/        # calls to the campaigns service, labels
│       ├── components/       # pieces shared by several pages
│       ├── dice/             # dice tray, chances chart, roll history
│       ├── hooks/            # page title, form state
│       ├── pages/            # one folder per page (campaigns: /play, /play/<id>, /join; /dice)
│       ├── glossary/         # SRD glossary for players: /glossary/<category>/<entry>
│       └── srd/              # raw view of the imported SRD: /srd
├── shared/                   # Zod schemas and types used by both sides (juanderer-shared)
│   └── src/
│       ├── auth/, errors.ts  # auth contracts, error body of every service
│       ├── campaigns/        # campaigns, members and join codes
│       ├── maps/, table/     # maps and table contracts
│       ├── srd/              # SRD entries, effect and action formats, srd API responses
│       └── dice/             # rolls, visibility, history and probabilities contracts
├── rules/                    # rules engine shared by server, web and mobile (juanderer-rules)
│   └── src/
│       └── dice/             # dice notation parser, roller, probabilities (see docs/Dice.md)
├── mobile/                   # Android app (Expo)
│   ├── app.json              # app name, icons, Expo settings
│   ├── index.ts              # registers the root component
│   └── src/
│       ├── App.tsx           # root component
│       └── theme.ts          # the web palette, for React Native styles
└── backend/
    ├── .env.example          # template for backend/.env (optional: database URL, secrets)
    └── src/
        ├── config.ts         # service ports, database URL, secrets
        ├── setup.ts          # `npm run setup`: database, migrations, SRD import
        ├── main.ts           # production: the gateway and every service in one process
        ├── db/               # `npm run db:migrate`, and creating the local database
        ├── lib/              # server kit: createServiceApp(), errors, validation, identity, tokens,
        │                     # calls between services (internal routes, names, campaign roles)
        ├── gateway/          # single entry point: checks who is calling, forwards /api/<name>/*
        └── services/
            ├── auth/         # accounts and sessions (see docs/Authentication.md)
            ├── srd/          # SRD reference data and its import (see data/README.md)
            ├── maps/, table/ # maps as drawn, and the live table (see docs/MapsTableSeparation.md)
            ├── campaigns/    # campaigns, members and join codes (see docs/Campaigns.md)
            └── dice/         # server-side rolls and their history (see docs/Dice.md)
```

## Getting started

```bash
npm install
npm run setup                          # creates the database (first run only), its tables, and imports the SRD
npm run dev                            # front: http://localhost:5173, gateway: http://localhost:3000, services: 3001+
```

Needs [PostgreSQL](https://www.postgresql.org/download/) installed and running. The first `npm run setup` asks for the password of the `postgres` user (the one chosen during the PostgreSQL install) to create the `juanderer` user and database; later runs only update the tables and re-import the SRD. After a `git pull` that brings new migrations, `npm run db:migrate` updates the tables alone. In Git Bash, which cannot ask for passwords, pass it directly: `POSTGRES_PASSWORD='your-password' npm run setup`. `npm run srd:import` re-imports the SRD alone.

The SRD data is not stored in the repository: the first `npm run setup` (or `npm test`) downloads it once from a pinned commit of [5e-bits/5e-database](https://github.com/5e-bits/5e-database), checks it, and keeps it in `backend/.srd-cache/`. After that, everything works offline. `npm run srd:fetch` downloads it ahead of time. See `backend/src/services/srd/data/README.md`.

## Mobile app

```bash
npm run mobile                         # starts Expo's dev server and shows a QR code
```

On an Android phone, install [Expo Go](https://play.google.com/store/apps/details?id=host.exp.exponent) from the Play Store and scan the QR code with it. The phone and the computer must be on the same Wi-Fi network; if they cannot see each other (school or public network), `npm run mobile -- --tunnel` goes through the internet instead. Saving a file reloads the app on the phone.

Without a phone, start an emulator from Android Studio's Device Manager, then press `a` in the terminal where `npm run mobile` runs.

### Installing the APK

GitHub Actions builds the app as an APK on every merge to `main` and on every pull request that changes it (`.github/workflows/apk.yaml`); a build can also be started by hand from the Actions tab (Android APK, Run workflow). To install it:

1. Open the run in the Actions tab and download `juanderer-apk-<commit>` under Artifacts: a zip holding `juanderer-<commit>.apk`.
2. Copy the APK to the phone and open it. Android asks to allow installs from that app (Files, Chrome...) the first time.

Each new APK installs over the previous one. It is signed with React Native's public debug key: fine for testing, not for a store. The `android/` folder is generated during the build (`npx expo prebuild`) and not kept in the repository.

## Running it as in production (Docker)

Needs only Docker. Builds the frontend and the server, creates the database, applies the migrations, imports the SRD and starts everything:

```bash
docker compose up --build -d   # then open http://localhost:8080
docker compose logs -f server  # follow the server's logs
docker compose down            # stop (add -v to also delete the database)
```

| Container | What it runs                                                                                                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `web`     | nginx: the built frontend, and `/api/*` forwarded to `server` (port 8080, this machine only)                                        |
| `server`  | the gateway and every service in one Node process (`backend/src/main.ts`)                                                           |
| `setup`   | runs once before `server`: `npm run setup`, so the migrations then the SRD import (downloaded once, kept in the `srd-cache` volume) |
| `db`      | PostgreSQL 17, data kept in the `db-data` volume                                                                                    |

To look inside the database: `docker compose exec db psql -U juanderer -d juanderer`.

## Checks

The CI runs these from the repository root on every push and pull request:

```bash
npm run format:check   # Prettier (npm run format to fix)
npm run lint           # ESLint
npm run typecheck      # tsc in every workspace
npm run test:coverage  # Vitest, report in coverage/
npm run build          # production build of every workspace
```

## Adding a service

1. Create `backend/src/services/<name>/` with an `app.ts` exporting `createApp()` (built with `createServiceApp()` from `lib/`, see `services/auth/`) and an `index.ts` that listens on its port.
2. In `backend/src/config.ts`, add `<name>: { port: <port> }` to `services`. It is then reachable at `/api/<name>/...`.
3. In `backend/package.json`, add `"dev:<name>": "tsx watch src/services/<name>/index.ts"` and append it to the `dev` script.
4. In `backend/src/main.ts`, add it to `apps`, so it also runs in production (the typecheck fails until it is there).
5. If it stores data: put its SQL migrations in `services/<name>/db/migrations/` and add `<name>` to `servicesWithMigrations` in `backend/src/db/migrations.ts`. Its tables live in the `<name>` schema.
6. To answer other services, put the routes under `/internal`, behind `requireInternal()` (`lib/internal.ts`): the gateway never forwards them. To check someone's role in a campaign, use `createCampaignAccess()` (see `docs/Campaigns.md`).

## SRD attribution

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
