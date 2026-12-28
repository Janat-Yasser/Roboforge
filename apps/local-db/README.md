# local-db

PostgreSQL for development, without installing it. Run `pnpm db:local` and leave it running.

Your data is in `.data/pglite`. Change that with `PGLITE_DIR`, and the port (5432) with `PGLITE_PORT`.

It is meant for one developer. Use a real PostgreSQL for anything shared.
