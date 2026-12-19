# Contributing to pi-openai-web-search

Keep changes small, targeted, and tested.

Before opening a PR:

```bash
bun install --frozen-lockfile
bun run check
bun run test
npm pack --ignore-scripts --dry-run
```

Use Bun 1.5.0 for `check` and `lint:fix`. The syntax pass catches parser diagnostics
such as TS1098 that the type-aware pass omits. The latter checks type-only exports,
optional chains and promises. Keep both passes and the separate TypeScript compiler check.

`test/lint-fixtures.ts` maps 131 recommended checks from Biome 2.5.14 to Bun
diagnostics for the `.ts` files in scope. This includes the four explicit errors:
`noExplicitAny`, `noNonNullAssertion`, `useConst` and `useImportType`. The positive
fixture keeps bracket access, bare Node imports, regex control characters and
empty interfaces legal. These are representative cases, not a guarantee that
both tools diagnose every expression identically.

The fixtures run under `check`, not `npm test`, so the npm consumer job needs only
Node. Run `npm ci` and `npm test` to verify it.

If behavior changes, update `README.md`, `CHANGELOG.md`, and tests.

Tests follow `#given X #when Y #then Z` naming with `// given / // when / // then` body comments.

Do not use `any`, `@ts-ignore`, or `@ts-expect-error`. Validate and narrow unknown data at boundaries.
