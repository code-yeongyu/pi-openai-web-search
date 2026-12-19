# pi-openai-web-search

[![ci](https://github.com/code-yeongyu/pi-openai-web-search/actions/workflows/ci.yml/badge.svg)](https://github.com/code-yeongyu/pi-openai-web-search/actions/workflows/ci.yml) [![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

OpenAI native web search extension for the [pi coding agent](https://github.com/badlogic/pi-mono/tree/main/packages/coding-agent).

This package is the standalone extraction of senpi's former builtin `openai-web-search` extension.

## Behavior

The extension does not register a new local tool. It intercepts OpenAI Responses-family requests and ensures native web search is available by injecting `{ type: "web_search_preview" }` when the endpoint supports it.

| Case | Result |
|------|--------|
| API is `openai-responses` on `api.openai.com`, or `azure-openai-responses`, or `compat.supportsWebSearchPreview`, and no native preview tool exists | injects `{ type: "web_search_preview" }` |
| Existing native `web_search_preview` / `web_search_preview_*` tool exists | preserves it (no duplication) |
| Function variant named `web_search`, GA `{ type: "web_search" }`, or Anthropic `web_search_*` / `web_fetch_*` is present on a Responses payload | strips those entries and keeps/injects the native preview variant |
| Custom `openai-responses` endpoint without `compat.supportsWebSearchPreview` | strips native preview tools, source `include`, and preview `tool_choice` |
| Non-Responses API payload | strips leaked OpenAI native preview tools; leaves other tools unchanged |

It also appends a system-prompt section for supported Responses sessions indicating native web search availability.

## Installation

The package targets the [`pi`](https://github.com/badlogic/pi-mono/tree/main/packages/coding-agent) coding agent. Pi loads extensions from `~/.pi/agent/extensions/`, project `.pi/extensions/`, or via the `--extension` / `-e` CLI flag.

```bash
# From npm (once published)
pi install npm:pi-openai-web-search

# From git
pi install git:github.com/code-yeongyu/pi-openai-web-search

# Manual placement
git clone https://github.com/code-yeongyu/pi-openai-web-search ~/.pi/agent/extensions/pi-openai-web-search
cd ~/.pi/agent/extensions/pi-openai-web-search && bun install

# Dev / one-shot test
pi -e /path/to/pi-openai-web-search/src/index.ts
```

After installation, restart pi or run `/reload` inside an interactive session.

## Development

```bash
bun install --frozen-lockfile
bun run check
bun run test
pi -e ./src/index.ts
```

`check` uses TypeScript 7.1.2 and Bun 1.5.0's built-in lint and format commands, then verifies their behavior on isolated fixtures. `bun run lint:fix` applies fixes. TypeScript is strict, Node-only, and uses ESM imports with `.js` suffixes.

npm consumers can use `npm ci` and `npm test` without Bun. Both test commands run Vitest.

## Origin

Ported from `packages/coding-agent/src/core/extensions/builtin/openai-web-search/index.ts` in `code-yeongyu/senpi-mono`.

## License

[MIT](LICENSE).

## Related

- [senpi](https://github.com/code-yeongyu/senpi) — the fork/runtime these extensions are extracted from.
- [Ultraworkers Discord](https://discord.gg/PUwSMR9XNk) — community link from the senpi README.
- [Dori](https://sisyphuslabs.ai) — the product powered by senpi under the hood.
