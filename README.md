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
│       ├── App.tsx           # site layout (header, page, footer) and pages by path
│       ├── router.ts         # paths like /glossary/spells, followed without reloading
│       ├── components/       # site header and footer
│       ├── pages/home/       # home page
│       ├── glossary/         # SRD glossary for players: /glossary/<category>/<entry>
│       └── srd/              # raw view of the imported SRD: /srd
├── shared/                   # Zod schemas and types used by both sides (juanderer-shared)
│   └── src/
│       ├── maps/, table/     # maps and table contracts
│       └── srd/              # SRD entries, effect and action formats, srd API responses
└── backend/
    ├── .env.example          # template for backend/.env (database credentials)
    └── src/
        ├── config.ts         # service ports + database URL
        ├── gateway/          # single entry point, forwards /api/<name>/* to each service
        └── services/
            ├── example/      # template service
            └── srd/          # SRD reference data, import script in import.ts
```

## Getting started

```bash
npm install
npm run setup                          # creates the database (first run only) and imports the SRD
npm run dev                            # front: http://localhost:5173, gateway: http://localhost:3000, services: 3001+
```

Needs [PostgreSQL](https://www.postgresql.org/download/) installed and running. The first `npm run setup` asks for the password of the `postgres` user (the one chosen during the PostgreSQL install) to create the `juanderer` user and database; later runs just re-import the SRD. In Git Bash, which cannot ask for passwords, pass it directly: `POSTGRES_PASSWORD='your-password' npm run setup`. `npm run srd:import` re-imports the SRD alone.

The SRD data is not stored in the repository: the first `npm run setup` (or `npm test`) downloads it once from a pinned commit of [5e-bits/5e-database](https://github.com/5e-bits/5e-database), checks it, and keeps it in `backend/.srd-cache/`. After that, everything works offline. `npm run srd:fetch` downloads it ahead of time. See `backend/src/services/srd/data/README.md`.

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

1. Copy `backend/src/services/example/` to `backend/src/services/<name>/`.
2. In `backend/src/config.ts`, add `<name>: { port: <port> }` to `services`. It is then reachable at `/api/<name>/...`.
3. In `backend/package.json`, add `"dev:<name>": "tsx watch src/services/<name>/index.ts"` and append it to the `dev` script.

## SRD attribution

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
