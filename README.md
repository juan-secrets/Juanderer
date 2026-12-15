# Juanderer

A virtual tabletop for role-playing games: characters, maps, monsters, dice and combat, synced across two screens.

## Stack

- Frontend: React + TypeScript (Vite)
- Backend: Node.js + TypeScript, microservices behind a gateway
- Database: PostgreSQL

## Structure

```
juanderer/
├── package.json              # runs everything with `npm run dev`
├── frontend/                 # React app
│   └── src/
│       ├── App.tsx           # routes, with the header and footer around them
│       ├── api/client.ts     # calls /api/*, renews the session when it expires
│       ├── auth/             # who is signed in: AuthProvider + useAuth()
│       ├── components/       # pieces shared by several pages
│       └── pages/            # one folder per page
├── shared/                   # Zod schemas shared by the frontend and the backend
└── backend/
    ├── .env.example          # template for backend/.env (database URL, secrets)
    └── src/
        ├── config.ts         # service ports, database URL, secrets
        ├── db/               # `npm run db:migrate`
        ├── lib/              # server kit: createServiceApp(), errors, validation, identity, tokens
        ├── gateway/          # single entry point: checks who is calling, forwards /api/<name>/*
        └── services/
            └── auth/         # accounts and sessions (see docs/Authentication.md)
```

## Getting started

Needs Node.js and a running PostgreSQL.

```bash
npm install
cp backend/.env.example backend/.env   # set DATABASE_URL
npm run db:migrate                     # creates or updates the tables
npm run dev                            # front: http://localhost:5173, gateway: http://localhost:3000, services: 3001+
```

## Running it as in production (Docker)

Needs only Docker. Builds the frontend and the server, creates the database, applies the migrations and starts everything:

```bash
docker compose up --build -d   # then open http://localhost:8080
docker compose logs -f server  # follow the server's logs
docker compose down            # stop (add -v to also delete the database)
```

| Container | What it runs                                                                   |
| --------- | ------------------------------------------------------------------------------ |
| `web`     | nginx: the built frontend, and `/api/*` forwarded to `server` (port 8080)      |
| `server`  | the gateway and every service in one Node process (`backend/src/main.ts`)      |
| `setup`   | runs once before `server`: `npm run db:migrate` (later: SRD import, demo data) |
| `db`      | PostgreSQL 17, data kept in the `db-data` volume                               |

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
4. If it stores data: put its SQL migrations in `services/<name>/db/migrations/` and add `<name>` to `servicesWithMigrations` in `backend/src/db/migrations.ts`. Its tables live in the `<name>` schema.
