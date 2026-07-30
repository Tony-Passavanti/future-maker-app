# Environment variables

Canonical list of env vars the app reads. Keep `.env.example` in sync with this table.

| Key                                     | Scope           | Local source                             | Prod source              | Purpose                                                                                                                          |
| --------------------------------------- | --------------- | ---------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`              | client + server | `supabase status`                        | Vercel env               | Supabase project URL                                                                                                             |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`         | client + server | `supabase status`                        | Vercel env               | Anon (RLS-gated) key                                                                                                             |
| `SUPABASE_SERVICE_ROLE_KEY`             | server only     | `supabase status`                        | Vercel env (server only) | Bypasses RLS — use only in trusted server code                                                                                   |
| `ANTHROPIC_API_KEY`                     | server only     | Anthropic Console -> `.env.local`        | Vercel env (server only) | Claude API key for Chatty structured edits and semantic starter-intent interpretation                                            |
| `OPENAI_API_KEY`                        | server only     | OpenAI dashboard -> `.env.local`         | Vercel env (server only) | OpenAI API key for Chatty image previews, offline semantic asset-index generation, and runtime semantic starter asset resolution |
| `FMS_FAKE_CHATTY`                       | server only     | Playwright config sets `1` for E2E only  | unset                    | Deterministic fake Chatty model for local E2E tests                                                                              |
| `FMS_FAKE_CHATTY_SURFACE_INVALID_EDITS` | server only     | Playwright config sets `1` for E2E only  | unset                    | Lets fake Chatty return invalid bounded edits for validation-feedback E2E coverage                                               |
| `FMS_FAKE_STARTER_PLANNER`              | server only     | Playwright config sets `1` for E2E only  | unset                    | Deterministic fake starter planner for local E2E tests                                                                           |
| `FMS_FAKE_SEMANTIC_INTERPRETER`         | server only     | Playwright sets `snowy-anchor` for E2E   | unset                    | Exact deterministic semantic fixtures for cross-family local E2E tests                                                           |
| `FMS_FAKE_SEMANTIC_COMPLETENESS`        | server only     | Playwright sets `complete` for E2E       | unset                    | Deterministic semantic completeness provider for local E2E tests                                                                 |
| `FMS_FAKE_SEMANTIC_ASSET_EMBEDDINGS`    | server only     | Playwright sets `snowy-anchor` for E2E   | unset                    | Deterministic cross-family runtime semantic asset embeddings for local E2E tests                                                 |
| `FMS_FAKE_IMAGE_GENERATION`             | server only     | Playwright config sets `1` for E2E only  | unset                    | Deterministic fake image previews for local E2E tests                                                                            |
| `PLAYWRIGHT_PORT`                       | test process    | Playwright command; defaults to `3000`   | unset                    | Optional local E2E server/base-URL port; supply it to the Playwright process, for example `PLAYWRIGHT_PORT=3012`                   |
| `FMS_SAFETY_ENCRYPTION_KEY`             | server only     | `openssl rand -base64 32` → `.env.local` | Supabase Vault           | AES-GCM key for `safety_events.trigger_content_encrypted`                                                                        |

## Rules

1. **`.env.local` is the only place local secrets live.** It's gitignored by Next.js default.
2. **`.env.example` lists every key with an empty value.** Update it in the same PR that introduces a new variable.
3. **`NEXT_PUBLIC_*` is the only prefix exposed to the browser.** Anything else stays server-side.
4. **Service-role key never reaches the client.** Use it only in route handlers, server components, or scripts that run in a trusted environment.
5. **Prod values** live in the Vercel dashboard (most keys) and Supabase Vault (encryption key). Never in the repo, never in logs, never in test output or PR descriptions.

## Semantic asset index generation

The generated semantic asset index is a versioned repository artifact. Generate
or refresh it locally with:

    npm run generate:semantic-assets

The command reads `OPENAI_API_KEY` from `.env.local`, embeds only controlled
metadata from the server-owned shared-asset catalog, and never sends child
prompts, user text, or generated child assets. It reuses unchanged vectors, so
running it again without a catalog, model, or dimension change produces no
artifact diff. A missing key or invalid provider response fails before replacing
the existing artifact.

## Adding a new variable

1. Add the key to `.env.example` with an empty value.
2. Add a row to the table above.
3. Document the local source and the prod source.
4. Reference the key via a typed accessor (e.g., a small `lib/env.ts` helper) rather than scattering `process.env.*` reads.
