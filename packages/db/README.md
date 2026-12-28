# db

Accounts, projects, revisions, files and builds, in PostgreSQL.

- `src/schema.ts`: the tables
- `migrations/`: the steps that create them
- `src/migrate.ts`, `src/seed.ts`: set up a database and fill in the parts library
- `src/storage.ts`: where finished builds are kept

After changing `schema.ts`, run `pnpm db:generate` and commit the new migration with it.

Reads `DATABASE_URL`, `DATABASE_POOL_SIZE` and `ARTIFACT_DIR`. Uses `spec` and `catalog`.
