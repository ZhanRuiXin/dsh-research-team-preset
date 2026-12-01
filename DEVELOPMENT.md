# Development

Internal notes for working on this preset. The public overview is in [README.md](README.md); the branch rules are in [AGENTS.md](AGENTS.md).

## Repository layout

```text
dsh-research-team-preset/
├── README.md                 # Public overview (canonical, English)
├── DEVELOPMENT.md            # This file
├── AGENTS.md                 # Branch and merge rules for coding agents
├── CHANGELOG.md
├── LICENSE
├── cordis.patch.yml          # Preset declaration: one preset row, prompt row, role-brief row, tool rows, settings row
├── package.json
├── prompt/
│   ├── core.md               # Shared persona every member loads
│   └── roles/                # One brief per role (lead, advisor, researcher, …)
├── plugin/
│   ├── index.js              # research_project, research_workspace_init, research_scope_check, worklog protocol
│   ├── modeled-teammates.js  # spawn_teammate_with_model, research_team_routes, permission handling
│   ├── prompt.js             # Mounts prompt/core.md and the per-agent role brief section
│   ├── role-context.js       # Maps spawned teammates to the role brief injected for them
│   ├── roles.js              # Loads prompt/roles/*.md for injection and for the built-in skills
│   ├── library.js            # research_zotero: Zotero local-API reads and writes
│   ├── literature.js         # research_literature: project reading list and the panel route
│   ├── settings-file.js
│   └── settings-store.js
├── settings/index.js         # Settings API (GET/POST /api/dsh-research-team-settings)
├── client/index.js           # Plugins-page profile editor (prebuilt module)
├── locale/                   # Plugin-page title and description (en, zh)
├── docs/                     # Translated READMEs and translation notes
├── icon.svg                  # 36×36 plugin-page artwork (also panel/icon.svg)
├── panel/                    # Sidebar package inside the bundle, mounted by ./panel/index.js
│   ├── index.js              # Host half of the second client bundle
│   ├── client.js             # 科研 tab: roster, architecture, work items, experiments, literature
│   ├── locale/               # Plugin-page title and description for the row
│   └── LICENSE               # The panel's licence copy, shipped inside the bundle
└── test/
    ├── modeled-teammates.test.js
    ├── prompt.test.js
    ├── roles.test.js
    ├── literature.test.js
    ├── reminder.test.js
    ├── scope-check.test.js
    ├── plugin-metadata.test.js
    └── workspace-init.test.js
```

## Development loop

This repository is a local DSH bundle with no build step for the host code. The client page is a prebuilt `window.__ModuleLoader__.load` module in `client/index.js`.

1. Install the checkout as a `link:` dependency in a DSH profile.
2. Edit the host/client files.
3. Restart DSH (preset and client modules load at startup; HMR may handle some host changes).
4. Inspect the settings route and the Plugins page.

## Checks

```bash
node --check settings/index.js
node --check panel/index.js
node --check panel/client.js
node --check plugin/index.js
node --check plugin/modeled-teammates.js
node --check plugin/prompt.js
node --check plugin/roles.js
node --check plugin/library.js
node --check plugin/literature.js
node --check plugin/reminder.js
node --check plugin/lead-gate.js
node --check plugin/role-context.js
node --check client/index.js
npm test
```

`npm test` runs the twenty test files: spawn routing, permission inheritance and automatic team mode, the Lead tool gate, write-envelope scope checks, worklog scaffolding, the JSON worklog store, architecture cards and the experiment lifecycle, the shared persona and per-agent role injection, the role-brief provider, the Zotero local-API library client, the project literature index, the panel copy, the collapsible panel sections, the Zotero and deliverable openers, the lossless-JSON tool outputs, the ledger reminder, settings-route mounting, and the bundle's plugin-page display metadata plus the sidebar's in-bundle mount.

Parse `cordis.patch.yml` with the `yaml` package after stripping `!!js` tags, confirm the single `research-team` preset carries the prompt row, the role-brief row and the `research-modeled-teammates` row, then check `prompt/core.md` and every `prompt/roles/*.md` (`node tmp/val-prompt.cjs`). Keep the 12 READMEs structurally in sync (same `## ` and `### ` headings in each).

`prompt/core.md` is the whole team's system prompt, so it has a budget: about 20,000 characters, enforced by `test/prompt.test.js`. Every member pays for it on every turn; when a section grows, cut elsewhere in the same edit, and leave role duties in `prompt/roles/*.md` rather than in the shared core.

The reviewer's fresh final review is one scoped `subagent`. It needs `subagents.maxDepth >= 2` (the desktop profile sets 2); when the host keeps the default 1, the `subagent` call is refused at the depth limit and the reviewer falls back to its own review.

## Verification checklist

Manual end-to-end checks against a real profile:

```text
plugin_manager list_plugins              # bundle active
Config.listConfigs name=@deepseek-ai/dsh-agent-preset   # include:preset-research-team
new session -> Research Team Mode
list_agents                              # roles can be created
research_project                         # returns the current workspaceId
research_architecture op=list            # cards render in the Research sidebar
research_scope_check                     # envelope check on a card handoff
```

## Versioning

Semantic versioning. The current release is **0.3.4**; see [CHANGELOG.md](CHANGELOG.md). Releases are tagged from `main` as `vX.Y.Z`.

One package is published: `dsh-research-team-preset`, whose tarball carries the sidebar sources under `panel/`. The sidebar row mounts them with the relative specifier `./panel/index.js`: `cordis-plugin-loader` resolves a relative row against the patch file's own directory, so the row always finds the copy that shipped with the bundle, and `dsh-client-modules` treats that module location as authoritative, walks up to `panel/package.json` and still composes the sidebar's `./client` half as its own client bundle. `panel/package.json` is therefore `private` and not published; `npm publish` at the repository root is the whole release.

The Plugin page reads display metadata only from a package specifier: `locale/en.json` and `locale/zh.json` supply `meta.title` and `meta.description`, `./icon` supplies the artwork, and the bundle's own row names `dsh-research-team-preset`. The sidebar's relative row has no package specifier to read, so it is listed under its module path without a title, description or icon; that is the accepted trade-off for shipping one package. Do not switch the row back to a bare `dsh-research-team-panel` name unless the panel is published again: a nested package is not resolvable from a registry install of the bundle.
