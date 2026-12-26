# Repository rules

- `main` is the stable, released branch. Do not commit to it directly.
- All changes accumulate on `work` and are pushed to `origin/work`.
- A change reaches `main` only after the accumulated checks below pass on `work`.
- Releases are tagged from `main` as `vX.Y.Z`; a tag must point at the merged commit.

## Checks before merging `work` into `main`

```bash
node --check settings/index.js
node --check plugin/index.js
node --check plugin/worklog.js
node --check plugin/migrate.js
node --check plugin/modeled-teammates.js
node --check plugin/prompt.js
node --check plugin/roles.js
node --check plugin/library.js
node --check plugin/literature.js
node --check plugin/reminder.js
node --check plugin/lead-gate.js
node --check plugin/role-context.js
node --check client/index.js
node --check panel/index.js
node --check panel/client.js
node --test test/tool-render.test.js test/modeled-teammates.test.js test/scope-check.test.js test/workspace-init.test.js test/settings-route.test.js test/architecture.test.js test/worklog.test.js test/migrate.test.js test/team-mode.test.js test/lead-gate.test.js test/prompt.test.js test/roles.test.js test/library.test.js test/tool-output.test.js test/literature.test.js test/panel-i18n.test.js test/panel-sections.test.js test/panel-registration.test.js test/reminder.test.js test/zotero-open.test.js test/open-file.test.js test/plugin-metadata.test.js test/client-catalog.test.js test/readme-i18n.test.js
```

- Parse `cordis.patch.yml` with the `yaml` package (strip `!!js` tags first), confirm both presets are declared: `research-lite` (listed first, a prompt row in `lite` mode, no role-brief, modeled-teammates or agent-team rows) and `research-team` (prompt row, the role-brief row and the modeled-teammates row), and that no inline `persona` row remains. Run `node tmp/val-prompt.cjs` to check `prompt/core.md`, `prompt/lite.md`, `prompt/lite-worker.md` and every role brief.
- Keep the 12 READMEs in sync with `README.md`: 23 `## ` and 13 `### ` headings in each, the same number of blocks per section, the current release in every install spec, and no English paragraph left inside a translation. `test/readme-i18n.test.js` enforces all four; `node scripts/build-panel-i18n.mjs` regenerates the panel copy after a dictionary edit.
- `npm pack --dry-run` ships only the files whitelist (no `test/`, no `tmp/`).
- Grep the shipped docs and persona for banned wording: `venue`, `submission`, `publishable`, `CCF`, `camera-ready`, `prestigious`.

This repository is a local DSH bundle with no build step; see `DEVELOPMENT.md` for the development loop and the check list.
