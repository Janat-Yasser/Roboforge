# assistant

The AI assistant. It never writes files. It suggests the same commands the editors use, and nothing changes until you accept them.

All of it is in `index.ts`: the tools it can use, the conversation, and the client for the API.

Uses `spec`, `ir` and `codegen`. Test it with `pnpm test packages/assistant`, which needs no API key.
