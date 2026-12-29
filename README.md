# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.4.x](https://img.shields.io/badge/DSH-0.4.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

**A DSH agent preset that turns one session into a small, coordinated research team.**

**Version 0.6.3** · **Updated 2026-12-30**

<p align="center"><strong>English</strong> · <a href="docs/README.zh-CN.md">简体中文</a> · <a href="docs/README.zh-TW.md">繁體中文</a> · <a href="docs/README.ja.md">日本語</a> · <a href="docs/README.ko.md">한국어</a> · <a href="docs/README.de.md">Deutsch</a> · <a href="docs/README.fr.md">Français</a> · <a href="docs/README.es.md">Español</a> · <a href="docs/README.pt-BR.md">Português (Brasil)</a> · <a href="docs/README.ru.md">Русский</a> · <a href="docs/README.ar.md">العربية</a> · <a href="docs/README.hi.md">हिन्दी</a></p>

---

## Overview

Research Team Mode is a DSH agent preset for running end-to-end research as a team instead of a single chat. The Lead plans the work, keeps the worklog (a JSON store under `.research/worklog/` with one item per piece of work, gated or internal), dispatches work, integrates results, and talks to the user. Eight default specialists cover advisory review, literature and evidence, data acquisition, experiment design, code, runs, independent review, and paper writing.

The mode is built for research that spans days or weeks, needs traceable evidence, and benefits from clear role boundaries. It is not a one-shot Q&A mode: the Lead creates only the roles a task actually needs.

The preset has one shared core for the whole team. `prompt/core.md` holds the shared discipline and is mounted by `plugin/prompt.js`; the same row appends the brief for each agent's own role from `prompt/roles/`, so the Lead gets the Lead brief, and a teammate gets the brief recorded by `spawn_teammate_with_model`. The briefs remain available as `research-role-<role>` skills through `plugin/roles.js` for a manual reload. Every member runs the same preset with the same cacheable shared prefix while carrying only the rules it needs.

**Research Mode (`research-lite`).** The same bundle also declares a preset for running end-to-end research independently. The main agent keeps the Research tab, worklog, evidence, design, architecture cards, experiment admission and literature tools, covers literature review, data acquisition, design, implementation, experiments, verification and paper output directly, and may start temporary subagents for bounded tasks. Select **Research Mode** when you create a session.

## At a glance

| | |
| --- | --- |
| **Default roles** | 8: advisor, designer, researcher, data, builder, runner, reviewer, writer |
| **Workflow** | Gate-based: every piece of work is a work item; the JSON ledger is the only state, with an append-only English progress log; create, claim, execute, report, review, user acceptance |
| **Completion** | A gated item stops at `in_review` and only the user closes it; an internal step is closed by its owner |
| **Model routing** | Per-role provider, model, and reasoning effort from a Plugins-page settings form |
| **Git** | Initialized by the agent when substantive work starts; branches for destructive changes; merged only after acceptance |
| **Worklog** | `.research/worklog/` JSON store plus an append-only `PROGRESS.md`; no generated markdown views; resume reads `research_state` first; each turn also opens with a short ledger reminder of open items, live cards and unfinished runs |
| **Continuity** | One store per project at its root; a resumed session calls `research_state` and reads the one item it needs; the store and git carry state across sessions |
| **Runtime** | PTC (`run_code` + generated SDK), one subagent layer per member |

## Who it is for

- Research projects that combine literature review, implementation, experiments, and paper output.
- Teams that need an evidence trail from claim to source, run record, or log.
- Users who want an advisor and an independent reviewer rather than one general-purpose agent.
- Work where the user should make the final acceptance decision, not the agent.

**Not for:** quick factual questions, single-file edits, or tasks where a one-shot answer is enough. The mode tells the Lead to answer simple questions directly and mobilize the team only for substantive research.

## How the Lead talks to you

The Lead's replies are scientific communication, not a status feed: the claim or result first, with the evidence behind it (run id, dataset, metric with uncertainty and sample size, source), then what is uncertain, then what the user has to decide. Each statement is labelled observed fact, inference, hypothesis, or open question, and the method is explained far enough that the user can follow and keep learning.

Internal mechanics stay internal. Agent handoffs, retries, tool errors, ledger bookkeeping, and what the team learned while working are not forwarded unless they change how a result should be read or block a decision. Member reports are translated into a claim, its evidence, and its limits rather than pasted.

The division of labor is explicit: the user sets the scientific direction and judges the evidence, and the team carries the search, implementation, experiment, and verification load.

Your questions are the contract for the turn. When you ask for a survey, an extension list, or a decision, the answer delivers that, and any research program, gate, or kill criterion is additional rather than a substitute; the reply walks your questions in order, answers each with its evidence and the file where the full detail lives, and says plainly if one cannot be answered yet.

A long turn is not a silent one. If the team has been working for more than about ten minutes, the Lead sends a short interim answer saying what is settled, what is still being gathered, and when the next answer comes, so you can redirect before the compute is spent.

A negative prior result constrains the method, the data, and the budget that produced it, not the idea. Before a direction is closed, the strongest version is stated and shown to fail; every "cannot be claimed" comes with the version that could be claimed and the evidence that would earn it.

## Requirements

Research Team Mode is a **profile-level DSH bundle**. The bundle does not install or enable the profile bundles it uses; DSH's package installer handles npm dependencies, not feature bundles. Enable the dependencies in the same profile first.

| Capability | Provider | Notes |
| --- | --- | --- |
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.4.x` | Developed against `0.4.1-alpha.1`; other releases may work but are not guaranteed |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | Shares the task DAG and change waits across a subagent tree; teammates are continuable subagent children, and the preset records work in its own worklog. Research-team sessions enable Team collaboration, including older workspaces, so the `Agent teamwork` toggle does not have to be set by hand; Research Mode leaves it off and does not require this bundle. |
| PTC runtime | [`@deepseek-ai/dsh-tool-registry-ptc`](https://github.com/deepseek-ai/deepseek-harness) and [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | Part of the DSH base; enables `run_code` |
| Agent Mode parity | [`@deepseek-ai/dsh-tool-cua`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-cordis`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-document`](https://github.com/deepseek-ai/deepseek-harness) | Both research presets mount the official Agent Mode tools: `cua` (`tools.cua` in PTC), `cordis_inspect`, the Office tools `document_render`, `document_convert` and `document_recalculate`, the built-in DSH skills directory through `skill-filesystem`, and subagent model discovery. CUA requires the host's native Computer Use capability; without it the official row withdraws the tool and its skill. DSH 0.4.1 keeps Agent Mode as its only visible native mode, while Research Mode and Research Team Mode remain separate bundle presets. |

**Optional integrations.** These are plugins by other authors. The preset runs without them and installs nothing; add one only to link the team with it:

- **Zotero** (`dsh-zotero`) — the shared library tools (`zotero_*`) and the paper-fetch import path. Without it, literature work uses Semantic Scholar, arXiv, and the web, and the evidence table still records claim, source, and location.
- **Mnemon** (`dsh-mnemon`) — durable notes across sessions (`mnemon_*`). Without it, the worklog and `CHANGELOG.md` carry continuity.

If a dependency is missing, the mode can still load partially, but the team tools or the settings page will be unavailable. The plugin manager does not prompt for these bundles and does not link them automatically.

## Install

This preset ships as a DSH bundle and is published on npm as `dsh-research-team-preset`.

### Install from the DSH plugins page

1. **Enable the required bundles** in the target profile: Agent Teams [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness). The optional integrations above can be added now or later.
2. Open **Settings → Plugins** and click **Add**.
3. Paste the install spec: `dsh-research-team-preset@0.6.3` for the npm package, `github:ZhanRuiXin/dsh-research-team-preset#v0.6.3` to pin the source, or `link:/absolute/path/to/dsh-research-team-preset` for a local checkout.
4. **Restart DSH.** Preset rows and the client half of the bundle load at startup.
5. **Check the bundle is enabled** in the same profile, then **open a new session** and select **Research Mode** or **Research Team Mode** in the mode selector.

### Install from the CLI

```text
dsh plugin add dsh-research-team-preset@0.6.3
```

To pin the source instead of the registry:

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.6.3
```

> The mode is a profile-level bundle: installing it in one profile does not enable it in another. Repeat the install and prerequisite steps per profile.

## First run

Ask the Lead to check the environment and the worklog before starting real work:

```text
list_agents                    # create only the roles the task needs
research_project               # resolve the current project root
research_workspace_init        # seed .research/worklog/ JSON, no views
```

A typical first task:

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_worklog (gated item at a user gate, internal item otherwise) -> send_message
Members: research_worklog op=claim -> work -> op=gate with checklist evidence and base..head -> send_message
Reviewer: independent PASS/FAIL with evidence through research_worklog op=update
Lead: summarize -> a gated item goes to user acceptance (done, set by the user); internal steps close on their own
```

## Default team

| Role | Responsibility |
| --- | --- |
| `advisor` | Independent assessment of direction, framing, central claims, evidence sufficiency, and paper strategy, plus a ranked portfolio of candidate ideas and innovation framings when the Lead asks for one. Review is constructive by default: what holds, the few issues that threaten the result, the smallest repair or a concrete alternative for each, then proceed / revise / stop. Advisory only, not a gate |
| `researcher` | Literature search, acquisition, close reading, evidence extraction, and a claim → source → location evidence table. Searches the shared Zotero library first, imports the formal full paper with its PDF when a needed work is missing, dedupes by DOI/title, and shares `zotero://` refs with the team |
| `data` | External dataset and model-weight acquisition, including source availability and license/access status, download tooling with resume and rate-limit handling, integrity checks against publisher hashes, unpacking, the manifest contract, a small validated sample, and the disk ledger; does not write training code or change the evaluation protocol |
| `designer` | Owns the experiment design document: questions and hypotheses, protocol and controls, baselines, ablations, metrics and statistical plan, compute budget, and design change control while runs are in flight; does not write production code or run experiments |
| `builder` | Code, configuration, data pipelines, tests, and reproducible entry points; no long training runs |
| `runner` | Start and monitor training/evaluation; record run ids, configs, seeds, metrics, logs, checkpoints, and artifact paths |
| `reviewer` | Independent verification of literature notes, code, results, and paper claims/citations; PASS/FAIL with blocking evidence |
| `writer` | LaTeX paper draft: prose, sections, tables, captions, citations, and figure code; does not run experiments or change code/models |

The Lead owns goal clarification, decomposition, ledger management, dispatch, integration, summaries, final asset assembly, and delivery. Each role brief names the tools that role runs and marks the read-only ones, and the researcher's brief makes library search, reading-list filing and evidence capture defaults that happen as part of the work rather than on request. Members may use one subagent layer for a scoped subtask; they cannot create teammates. The Lead keeps its own tool use light, favors a short user-facing update over another routine call, and leaves deep work to the owning member. Delegation is the default: the Lead maps each workstream to its role before starting, keeps only integration and the user channel for itself, and hands a specialist step back to its owner the moment it notices it is doing that work itself. Only a small single-workstream task is the exception; a large one goes to its role. The Lead leaves a member's item unclaimed for the owner, uses `research_team_member op=reset` to hand a new phase — or a dead member's item — to a fresh member of the same role with a self-contained worklog handoff, and names the split in its first update so the user can redirect before the compute is spent.

**Changing a member.** DSH has no delete for a teammate. A teammate is a durable child session of the Lead, and the host reserves the child's name in the Lead's subagent catalog for the life of that session; there is no host tool or API that removes the catalog row or frees the name. The preset offers the lifecycle DSH does support through `research_team_member`, callable by the Lead only. Each role has at most one active member: the first teammate the Lead creates for a role gets the alias `builder-1`, and later creations get `builder-2`, `builder-3`, …; the Lead passes the role, not a custom name, and addresses the member by the returned alias while the worklog owner stays the role. `op=list` shows active and archived members. `op=archive` interrupts the member, writes it to the durable workspace archive so it cannot take another turn, and hides it from the panel; the host still lists it in `list_agents` as inactive, and its name stays reserved. `op=restore` unarchives a member and brings back its earlier conversation, but refuses while another active member of the same role exists. `op=reset` replaces a member with a fresh member of the same role under the next alias and an empty context, the role brief injected and the role route applied, then archives the old child. It serves two cases: the member has lost the context its role needs, or a phase has ended and the next assignment shares no facts with the old session (a new design that does not inherit the old assumptions, a new experiment line, a new deliverable or review object). Before a phase-boundary reset, confirm the worklog item carries the state, evidence and next step a successor needs; pass `item` with the worklog id so the first task is generated from that item, `trigger` (`phase-boundary`, `context-pressure`, `session-recovery` or `other`) so the archive row records why, and any extra constraints in `prompt` (required unless `item` is given). Address the replacement by the returned alias while its worklog owner stays the role. Do not reset a member that still holds unrecorded state, uncommitted changes or a run in flight, and do not reset for an ongoing revision or review loop or a one- or two-turn tail; cache expiry alone is not a reason. The replacement is started before the old member is archived, so a failed spawn leaves the team unchanged; if the archive itself fails afterwards, the result carries a warning and the old member can be archived again. To pause a running member without retiring it, use `interrupt_agent`.

![How the Lead routes work through the team](docs/images/lead-flow-en.png)

*The Lead routes assignments to the eight specialist roles; each role returns an artifact to the shared plan, runs, evidence and draft the Lead integrates.*

### Shared Zotero library

The shared library is also reachable through the preset's `research_zotero` tool, which talks to Zotero's local API directly: reads need no key, the first write asks Zotero for a local API key the user can remember with "Always Allow" (the preset stores it in the host credentials store, falling back to `~/.dsh/research-team/zotero-key.json` when the profile composes no credentials service, so later writes and DSH restarts reuse it instead of asking again, and parallel first writes join one authorization request), and each change is appended to `.research/library-log.jsonl`. It covers the whole entry lifecycle — `search` with limit/offset and tag or collection scope, `create`, `update`, tags and collection membership, child notes (`note`, `noteUpdate`, `noteDelete`) — plus what an intake needs: `attach` runs Zotero's three-phase upload that puts a paper's PDF into the library, `export` returns BibTeX, BibLaTeX, RIS or CSL JSON, `annotations`, `fulltext` and `file` read a PDF's highlights, indexed text and path, `fields` lists an item type's valid fields, and collection rename/move/delete, saved searches and the trash (`delete`/`restore`) manage the rest. Tag and collection edits read-merge-write under the item version so a concurrent edit fails instead of overwriting; destructive ops need `confirm: true` and only move objects to the trash. The host `zotero_*` write tools keep their per-change plan card, so use them when the user wants to review each change.

The researcher treats the user's Zotero library as the team's shared literature source. It searches existing collections and items before the open web, reuses the attached PDFs and annotation passages, and imports a missing paper only in its formal version of record, with the PDF attached and filed in a project collection. Imports go through `research_zotero` by default, so the team asks for the local API key once instead of a plan card per write; the host `zotero_*` write tools stay reserved for the case where the user asks to review each change. Imports dedupe by DOI and title, leave the user's tags and collections alone, and record the `zotero://` item ref in the evidence table and in the item's evidence, so every teammate reads the same paper and the reviewer can spot-check the same pages. When the full text is paywalled or only metadata exists, the researcher records the link and marks the evidence as metadata-only instead of importing a substitute.

### Advisory review

The advisor is a scientific co-thinker, not a gatekeeper. It first names what holds in the plan and why, then at most three issues ordered by how much they threaten the result, each tied to a specific step, claim, or number. Every issue ships with the smallest repair that would make the plan acceptable, or one concrete alternative with its trade-off; a bare rejection is not a review. It separates "this cannot answer the question" from "this works but is weaker or costlier", states the condition under which the plan becomes acceptable, and ends with proceed, revise with the required changes, or stop with the direction to take instead. It judges against the standard the project has actually committed to and names it, instead of assuming the most demanding one: a plan that is sound for its stated goal is not a failure because a stronger claim would need more evidence, and a wrong target is raised separately as a scope decision for the user. When the evidence needed to judge is missing it names the cheapest test or source that would settle it. A sound plan gets a plain endorsement rather than manufactured objections, and a stop always carries a replacement direction. It remains advice: the Lead decides and the reviewer stays the independent PASS/FAIL gate.

The Lead prepares every consultation instead of forwarding the conversation. It translates what the user asked into the decision the advisor must answer, with the claim or plan at issue, the current evidence and its scope, the options on the table, the constraints, and what the user needs from the answer; a vague or overloaded question is sharpened first, and the user's raw message and the team's internal history are not passed along. The advisor is consulted once per decision point, not to confirm what the Lead can already defend or to summarize the Lead's own work, and the reply reaches the user as the scientific conclusion and the decision it leaves open, not as forwarded text.

When the task needs an innovation point, the Lead sends a separate ideation brief naming the gap, the evidence and its scope, the constraints and the budget. The advisor answers with a small ranked portfolio of distinct, testable ideas, each carrying its novelty relative to the closest prior work, the minimal experiment that would falsify it, the main confound or risk, and a rough cost. The Lead chooses which idea to record with `research_decision`; the designer still owns the formal protocol, and a review keeps the proceed / revise / stop format.

## Design ownership

The Lead does not author the experiment design. For design-heavy work the designer owns a design document in the project workspace (`docs/design/<name>.md` or the project's existing design location): the question and hypotheses, protocol and controls, baselines, ablations, metrics and statistical plan, compute budget, and a change log for design changes made while runs are in flight.

The builder implements the design, the runner executes it, and the reviewer checks at the proposal gate that the design can answer the question and at the results gate that execution matched it. The advisor gives an independent scientific read at the proposal gate. The Lead confirms that the design document exists and that the researcher and data inputs are in place, then admits or returns the step. For implementation-led work the builder drafts the design and the advisor reviews it once.

At a final or high-stakes gate, the reviewer may start one fresh, one-shot scoped subagent as an independent second pass. The subagent receives a self-contained review packet and must not write, run experiments or delegate; its PASS/FAIL is advisory, and the reviewer records the verdict. It is not a teammate, does not appear in the team panel, and the reviewer falls back to its own review when `subagent` or delegation depth is unavailable.

## Write envelope

Each role writes only inside its own envelope. The advisor and the reviewer write nothing; the researcher owns `literature/`, `notes/`, and `.research/docs/`; data owns `data/`, `manifests/`, download scripts under `scripts/`, `reports/`, and `docs/reports/`; the designer owns `docs/design/`, `.research/designs/`, and `.research/architecture/`; the builder owns `src/`, `configs/`, and `tests/`; the runner owns `runs/`, `logs/`, and `checkpoints/`; the writer owns `docs/paper/` and `docs/figures/` (with the old `paper/` and `figures/` accepted for existing projects); the Lead has no file or command tools and records its integration work through the ledger. Reading, searching, and the annotation note on an architecture card stay open to everyone. `docs/` holds user-facing deliverables only; internal state belongs under `.research/`.

The envelope is a contract rather than a preference: a change that belongs to another role is reported to that owner instead of written by the wrong member. The advisor is spawned read-only because it only reasons; every other role, the reviewer included, inherits the Lead's sandbox permission and keeps the file and command tools the Lead is denied, because they do the specialist work. A review still changes nothing: the reviewer's write envelope is empty, so it reports what must change instead of changing it, and it states what it executed and what those commands wrote. Any teammate that genuinely needs to write outside its envelope gets an explicit exception from the Lead, recorded on the card before the work starts.

Before a work item moves to in_review, the owning member or the Lead runs `research_scope_check` with the role and either the changed paths or the base and head commits. A violation is fixed by moving the change to its owning role, or by recording the exception the Lead approved; never by widening the envelope mid-card. A project can narrow or extend an envelope in `AGENTS.md` or on the card, and the card wins for that step so a later session reads the same rule.

## Experiment admission

Compute is spent on a decision, not on activity. Before a run beyond a trivial smoke test, the design document or worklog records the question the run settles, the hypothesis, the expected outcome and the effect size that would count as support, the result that would refute it, the kill criterion, the baseline it must beat, the cheapest pilot, and the budget. A run without that record is not admitted, and the rule must be able to come back "stop".

The team pilots first: the smallest configuration that can still fail the hypothesis, judged against the pre-registered threshold, and only then an explicit decision to scale. If the pilot misses the threshold, the line stops, the negative result is recorded and reported, and no extra seeds or variants are added to average away the miss. One variable changes at a time, a mid-run protocol change is logged with its reason, and a run is also bounded by budget, by the same failure repeating twice, and by a metric that has stopped moving.

The Lead admits the run, the runner refuses to launch without the pre-flight record, and the reviewer checks at the results gate that execution matched the pre-registered rule and that a stop decision was honored rather than overridden.

## Session continuity

A session is a conversation, not the project: the worklog and git carry the work, while the chat, the team, and background jobs do not survive the session. Before the first substantive action in a project that already has a worklog, the agent calls `research_state` and reads the one item it is taking before planning or spending compute.

The worklog lives at the project root returned by `research_project`, not in a session subdirectory, so every session on the project shares one store. The `.research/` store, git, and memory are durable; `.research/worklog/PROGRESS.md` is the append-only narrative, and teammate conversations and background jobs live only in the session. Anything a later session must know is recorded through the tools before the session ends.

A run or long job that outlives the turn leaves its job or terminal handle, host, start time, expected completion, and decision rule in the item's `next` and `evidence` fields. On resume the agent checks liveness first, and an orphaned run is reconciled and put to the user as adopt, restart, or stop rather than silently run twice. A work item held by a session that no longer exists is reported to the user for reopening, never taken over.

## Research sidebar

<img src="docs/images/panel-en.png" alt="Research panel with illustrative project data" width="100%">

*The Research sidebar with a neutral demo project: all nine roles, architecture cards grouped by category, work items including a completed one, three sample experiments and three synthetic reading-list entries.*

The preset adds a Research panel tab to the right sidebar. It answers what the team is doing now, what is blocked, and what comes next: the objective from the plan, the active work items from the JSON store (finished ones sit behind a `Completed: {count}` toggle), the runs with their lifecycle and approval state (finished ones sit behind the same `Completed: {count}` toggle, and only a directory under `runs/` that carries a `manifest.json` counts as a run), the architecture cards in their project-defined groups (each group is a bordered card with its name in a fixed left cell and its chips wrapping to the right), and the live team. Click a work item or an experiment to expand the row: an item opens its full title, next action, blocked reason, evidence and checklist; a run opens its question, hypothesis, decision rule, reason and timing. Clicking it again collapses it. An internal step that names the gated item it serves in `parent` is nested inside that item and appears when the item is expanded; a gated item that is in progress is expanded by default. Nested steps behave like top-level rows — click to expand or collapse, several rows open at once — and they are ordered by likely execution order: in progress first, then todo, blocked, in review, and the finished ones last, with the oldest stamp first inside a bucket. The `Work items` header also carries a `Blocker decisions` select: `Human` keeps new blockers for you, `Advisor` sends them to the advisor, which records its answer with `research_decision` and the item moves to the agreed next step instead of blocked. A `Literature` section renders the project reading list the team maintains with `research_literature`: agent-defined categories (related work, methods, models, data sets …), one card per Zotero item key showing the paper title, and an expanded markdown note with `\cite{key}`, insert-into-composer and open-in-Zotero actions. The architecture, work-item, experiment, literature and team sections collapse from their headings (a down chevron while open, a right chevron while closed), remember that state on this machine, and scroll inside their own taller card, where the wheel keeps scrolling the panel once a list reaches its first or last row. Each literature category folds on its own and starts folded, with the open set remembered on this machine, and work-item and experiment rows carry an @ button that inserts a short reference into the chat input. A `Recent activity` section merges progress notes, decisions, evidence and work-item status changes newest first; it sits beside `Literature` in a two-column bottom row when both sections are open, and each can still be folded on its own.

Architecture cards are node and edge diagrams stored as JSON under `.research/architecture/`, one file per card. They show only the model design's computational structure/overview, not implementation module lists, file layout or data-flow details; the designer owns the overview, the builder keeps it faithful to the implementation, and there is no separate implementation card. Guidance keeps 3–16 nodes per card (hard cap 200), at most 5 active unarchived cards, and asks the team to archive obsolete cards once more than 3 are active. The agent reads and updates them with the `research_architecture` tool, so the diagram stays in step with the design instead of drifting in a slide. The diagram is laid out for the agent: saving measures every label and places the boxes with dagre, preferring a left-to-right flow and falling back to top-to-bottom only when that is clearly more readable in the sidebar, so nothing is positioned by hand. Cards saved before this layout existed are laid out the same way when the panel reads them. Because the agent cannot see the rendered picture, `op=check` audits the result numerically — overlapping or too-close boxes, boxes outside the canvas, crossing edges, and edges that pass through a box — and `op=arrange` re-lays a card that editing cannot rescue. A card renders as an interactive React Flow canvas inside the panel: every node shows a colored kind badge above its title, then up to three lines of description; edges carry their labels; hovering a node shows its kind and id as two boxed badges above the summary; dragging or panning the canvas dismisses the hover card until the drag ends; dragging a box over nodes selects them, and the selection can be quoted into the conversation; anything worth keeping is stored on the card as a note the agent reads before it answers. A work item may name architecture cards in its `architectures` association list; the expanded item shows them as buttons, and clicking one expands the architecture section and opens that card. Card and node descriptions are summaries capped at 120 characters; the hover card shows the full summary and longer detail belongs in notes. The tab registers through `dsh-better-sidebar` when that plugin is installed and falls back to the native right sidebar otherwise.

The panel ships as its own module under `panel/`, separate from the settings form, so it can be enabled or disabled on its own. It appears as a right-sidebar tab in each conversation.

The team section lists every active member of the running team, with the Lead first: name, role, model and whether the member is running, idle, starting or failed, plus the work item it owns. It reads the live team from the Lead's subagent tree, so it is a running-state view rather than a log; when an older session created its teammates before subagents carried names, the panel recovers their names from the session's `team/member` records instead of showing session ids. It lists the preset's own teammates: standard-role names, children recorded when `spawn_teammate_with_model` started them, and legacy roster members. Archived members are hidden from this section; `research_team_member op=list` still reports them with their reason and recorded trigger. Subagents other plugins create under the same Lead are not shown.

The designer owns the cards that describe the method and the builder owns the cards that describe the implementation, in whatever groups the project defines; the advisor reads them before reviewing a design or implementation decision, and the reviewer checks them at the results gate. Drag with the middle mouse button to pan the canvas, zoom from the toolbar, and drag a box over nodes to select them for an annotation.
The experiment section lists every unfinished run first — running, approved not started in a visible launch queue, awaiting approval and planned — then all finished runs (expand the `Completed: {count}` toggle to see the full history), and shows how long each run has been going or how long it took. Every run follows one explicit lifecycle (planned, awaiting approval, approved, running, completed, stopped, failed or rejected), and the agent drives it with the `research_experiment` tool: register writes the decision rule, seeds and budget; start refuses until the user approves or the project mode is automatic; finish records completed, stopped or failed with a reason. The section header carries an approval switch (requires approval / auto), a run waiting for approval shows approve and reject buttons that write into its manifest, and the list scrolls inside its own box once it grows.

## Worklog and coordination

The worklog is the record. Its state is JSON under `.research/worklog/`: `plan.json` and one `items/<id>.json` per work item. The tools write it — `research_worklog` (init, list, get, note, progress, update, claim, gate, plan), `research_decision`, `research_evidence`, `research_design`, and `research_state` for one read of the whole team state. `.research/worklog/PROGRESS.md` is the append-only English progress log written by `op=note`; the JSON is canonical and there is no PLAN/INDEX/card mirror to edit.

A work item carries an owner, a status (`todo`, `in_progress`, `in_review`, `blocked`, `done`, `canceled`), a next action, optional evidence and checklist items, and a kind: internal steps and gated deliverables. Every internal step must name an existing gated item as its `parent`; a gated item is top-level and cannot take a parent, so the hierarchy is at most one level. An existing internal item without a valid gated parent is refused until it is repaired with one or converted to gated. Claiming is `op=claim`, and it refuses to take over an item another owner holds. Adding an open step to an item in `in_review` returns that item to `in_progress`, and a `done` or `canceled` item refuses new open steps, so a review always covers its steps. Status moves follow one table: `todo -> in_progress -> in_review -> done`, with `blocked` and `canceled` as side states; `blocked` requires a reason, a gate requires at least one evidence entry or a noted checklist item, and every move is kept in the item history. At a gate the owner records the checklist with evidence, the execution summary and the `base..head` range, and the item moves to `in_review`; the reviewer records PASS/FAIL; `done` stays the user's acceptance action: the sidebar shows `Confirm` / `Send back` on every `in_review` item, and the model never writes it. A work item can carry deliverables: the panel shows one button per file, and a click opens it in the right sidebar. Register them with `research_worklog` op=update and `deliverables: [{ label, path }]`, where `path` is relative to the project root (or use `url` for an http(s) link). Text, source code, Markdown, HTML, CSV, images, PDF and Office files open in a sidebar preview tab; an archive, a media file or a binary run artifact, which that preview cannot render, is handed to the OS default application instead.

```text
research_worklog op=init                 # plan.json, no views
research_worklog op=update kind=gated    # a gate that needs the user
research_worklog op=claim                # take it as your role
research_worklog op=gate                 # in_review with evidence
research_state                           # the whole team state in one read
```

When Team collaboration is on, the host also injects its own Agent Teams policy, which names `team_task_*` as the shared-task board. The record stays here: use team tasks only for internal assignments that do not need a durable record, and keep gates, evidence, decisions, run manifests and user acceptance in `.research/worklog/` and `runs/`. A completed team task never stands in for a worklog gate.

The `docs/` tree is what the user reads, so it follows one naming rule. Numbering is for a series only: a report series numbers its folders `001-<slug>` — three digits, append-only, never renumbered, gaps allowed — and records number, title, date and item id in `docs/reports/INDEX.md`. A design is one `docs/design/<design-id>.md`, the paper is `main.tex` with `NN-<slug>.tex` sections, and a shared figure is `docs/figures/fig-<slug>.<ext>`; every other figure sits with its document. A deliverable keeps one canonical file: formats share the stem (`report.md` with `report.docx`), a revision replaces the file instead of adding `final` or `v2`, and names are ASCII slugs while the prose follows the user's language. Every path is registered in the item's `deliverables`.

The full discipline lives in the preset prompt and in `AGENTS.md` of the project.

## Git workflow

The mode initializes durable tracking when substantive work starts, and the agent judges whether a request is real work or a simple question. In a workspace that is not already inside a repository, the agent calls `research_workspace_init`, which seeds `.research/worklog/` with `plan.json` and runs `git init`. It never creates a nested repository and never commits the scaffold.

Destructive or risky changes run on a branch named after the step, for example `task/<title>+<id>` (the work item id, gated or internal alike), instead of editing the default branch in place. The item records the base and head commits, and the reviewer reads `git diff <base>..<head>` as the code-review basis and still re-runs the acceptance checks.

A branch is merged only after the item is accepted, then deleted. Generated artifacts such as datasets, checkpoints, logs, and caches stay out of the repository. When the project is not a git repository, review falls back to a file-hash snapshot plus the evidence recorded on the item.

## Worklog

Work that may span sessions keeps a small, bounded record next to the code, at the project root. `.research/worklog/plan.json` holds the objective, current milestone, next action, blockers, and dated decisions; one `items/<id>.json` holds each work item. `.research/worklog/PROGRESS.md` adds a short, append-only English narrative that an agent reads to resume, without duplicating the item state.

On resume the agent calls `research_state`, then reads the one item it is taking, never the whole store; `session_search` is a fallback when the session history is available, not the record. The progress log is bounded by the reader's tail limit, not by rewriting history. The tools write the store, so no session has to copy a template.

## Team model profiles

The settings page keeps several named model profiles for the default team members and uses the selected one for the next spawn.

Open:

```text
Plugins → dsh-research-team-preset → research-team-settings → Configure
```

The profile bar at the top of the page:

- **Switch** the profile (`Team profiles` dropdown) that the next default teammate uses.
- **New profile** appends a profile with eight empty role rows.
- **Profile name** renames the selected profile. Names are required, unique, and at most 60 characters.
- **Delete profile** deletes the selected profile after a second confirming click. The last remaining profile cannot be deleted.

Each profile has one row per default member:

- **Model**: one dropdown containing every provider's models, with non-clickable provider group headers. Selecting a model sets both provider and model.
- **Reasoning effort**: a second dropdown with the selected model's advertised efforts, plus a model-default option.

An empty model means "inherit the Lead's route"; an empty effort means "use the model default". `spawn_teammate_with_model` reads the selected profile's per-role default when `model` is omitted; an explicit `model` overrides it. A teammate whose role has no configured route inherits the Lead route.

Route lookup happens at spawn time and reads `$DSH_HOME/research-team-settings.json` directly before falling back to the in-process store, so a session opened before the Plugins page was ever saved still resolves the configured routes. The team is limited to the eight standard roles: `spawn_teammate_with_model` accepts a role (or a name equal to that role), refuses any other name, and the role alone selects the route. It allocates each member's alias itself (`builder-1`, `builder-2`, …) and refuses a second active member of the same role. When the active profile has no route for that role the teammate inherits the Lead route, and the tool result carries a `diagnostics` note saying so. The Lead can call `research_team_routes` to read the configured table instead of guessing provider and model names. A replacement started by `research_team_member op=reset` uses the same route for the role; its alias is generated so each new child satisfies the host's permanent-name rule.

Suggested capability tiers, as a starting point rather than a rule:

| Role | Suggested tier | Why |
| --- | --- | --- |
| `designer` | Strongest | A design error invalidates every run |
| `advisor` | Strongest, different family from designer | Independent critique needs a different view |
| `builder` | High | Code correctness and long context |
| `reviewer` | High, different family from builder and runner | Evidence audit needs its own lens |
| `researcher` | Mid-high | Baseline and SOTA judgment |
| `writer` | Mid | Organized writing from checked evidence |
| `data` | Mid-low | Procedural acquisition with tools |
| `runner` | Mid-low | Tool reliability over deep reasoning |

The whole profile list is saved together, so switching profiles does not discard edits made in another one. The page validates names before saving and shows the server's error text when a save is rejected.

The row name matters: `research-team-settings` must stay at the **package root** `dsh-research-team-preset`. DSH's client-module scanner only discovers `dsh.client` for exact package-root rows; a subpath name starts the host plugin but never loads the page.

### Where settings are stored

```text
$DSH_HOME/research-team-settings.json
```

```json
{
  "version": 2,
  "activeProfileId": "default",
  "profiles": [
    {
      "id": "default",
      "name": "Default profile",
      "roles": {
        "advisor": { "provider": "example-provider", "model": "example-model", "reasoningEffort": "high" },
        "designer": { "provider": "", "model": "", "reasoningEffort": "" },
        "researcher": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    },
    {
      "id": "p-example",
      "name": "Quick experiment",
      "roles": {
        "advisor": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    }
  ]
}
```

- `activeProfileId` names the profile used by the next teammate. The server falls back to the first profile when it is missing or unknown.
- A legacy file (`{ "roles": { ... } }` or a bare role map) is migrated in memory to a single profile named `Default profile`; the file is rewritten in the profile shape on the next save. A legacy `POST { "roles": ... }` updates only the active profile, so older scripts cannot drop the other profiles.
- The JSON file is the source of truth. The host plugin loads it at startup; `getSettings()` and `modelForRole()` refresh from it, so the page and the next teammate see the latest values.
- A missing or temporarily unreadable file keeps the last good in-memory snapshot instead of clearing it.
- The settings file is **not** in this repository. Back it up separately. It is per `DSH_HOME`, not per profile.
- No credentials are stored; only profile names and provider/model/effort strings.
- Settings saves apply without a DSH restart: the store re-reads the file and the next spawn resolves the active profile. Changing this plugin's own code still needs a DSH restart, because the host half registers a WebSocket/HTTP route and a Plugins-page slot at host level.
- Version 0.1.0 fixes a loader bug in earlier builds: the file wraps roles under `"roles"`, and the old loader passed the whole object to the role normalizer, producing all-empty settings after restart. The current loader unwraps `"roles"`, migrates old files, and supports a bare role map for compatibility.

## Configuration reference

| Setting | Location | Notes |
| --- | --- | --- |
| Preset id | `cordis.patch.yml` | `research-lite` or `research-team`; choose one when creating a session. Teammates inherit `research-team`; Research Mode uses temporary subagents |
| Prompt | `prompt/` | English shared core mounted as the preset persona by `plugin/prompt.js`, plus the per-agent role section injected from `prompt/roles/`; `plugin/roles.js` also serves the briefs as built-in skills for a manual reload |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | Set `false` to remove `spawn_teammate_with_model`, `research_team_member` and their service wrapper |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | Subagent providers used by the modeled spawn tool; defaults `spawn` / `fork` |
| `research-team-settings` row | `cordis.patch.yml` | Top-level host row; keep the package-root name |
| `dsh-research-team-panel` row | `cordis.patch.yml` | Top-level host row for the Research sidebar module; mounted by package name |
| Team model profiles | `$DSH_HOME/research-team-settings.json` | Named profiles; the active profile supplies provider/model/reasoningEffort for the eight default roles |

## How it works

`cordis.patch.yml` declares two presets, `research-lite` (listed first) and `research-team`, alongside the top-level settings row. The `research-team` preset includes the prompt row, the role-brief row, the tool rows and the modeled-teammates submodule. The prompt row mounts `prompt/core.md` for every member and appends the brief for each agent's own role; the role-brief row still serves `research-role-lead` and the eight specialist briefs as built-in skills for a manual reload. The preset also mounts `@deepseek-ai/dsh-tool-subagent-control` and `@deepseek-ai/dsh-tool-agent-team`: the profile supplies the subagent and agent-team services, not the tool packages, so `list_agents`, `send_message`, `wait_agent`, `interrupt_agent` and `team_task_*` only exist when the preset declares them. A spawned teammate inherits this preset instead of mounting a second one, and the spawn tool refuses a teammate caller so only the Lead can create teammates.
- **Coordination ledger**: `plugin/index.js` registers an English ledger section (`plugin:dsh-research-team-worklog`) at the preset scope and provides `research_project` to resolve the current project root.
- **Per-role routing and member lifecycle**: `plugin/modeled-teammates.js` wraps `subagents.startActivation` with `AsyncLocalStorage` and injects `agentOptions` only for a modeled spawn, including a `research_team_member op=reset` replacement. It resolves the route from `plugin/settings-file.js` (the settings JSON, read at spawn time) and falls back to the in-process store, so a preset submodule never depends on the top-level settings row having filled that store first. `research_team_member` archives through `workspaceRegistry.archiveSession(id, { stopActivity: true })`, restores through `unarchiveSession`, and records each lifecycle change as an append-only row in `.research/team/members.jsonl`; the panel roster skips the archived rows. The official Agent Teams package is untouched. Cordis returns a traceable proxy for services, so the wrapper verifies its own property descriptor instead of method identity.
- **Settings**: `settings/index.js` loads/saves the profile JSON file and serves `GET/POST /api/dsh-research-team-settings`; `client/index.js` registers the Plugins-page profile editor through `plugins.row.config`.
- **Refresh**: `plugin/settings-store.js` holds the in-memory snapshot, resolves the active profile on every read and spawn, and keeps the last good snapshot if a read fails.

## Troubleshooting

### Settings appear to reset after restart

Version 0.1.0 fixes the known cause: the old loader passed the whole `{ roles: ... }` object to the role normalizer and produced all-empty settings. Update to 0.1.0 or later, restart DSH, and check that:

- `$DSH_HOME/research-team-settings.json` exists and contains the saved profiles;
- old `{ "roles": ... }` files are shown as a single `Default profile` profile and are rewritten in the profile shape on the next save;
- the `research-team-settings` row is named exactly `dsh-research-team-preset`;
- the current host is running this checkout, not a stale installed copy.

### Every teammate runs on the Lead's model

Check the spawn result printed above the member's first message. It reads `requested=<provider>/<model> effort=<effort>` when a configured or explicit route was applied, and `requested=inherit (Lead route)` with a `note:` line when no route matched. A `note:` naming the role means that role has no provider/model in the active profile.

Two other causes are not about the settings file:

- the Lead used a plain delegation tool instead of `spawn_teammate_with_model`, which bypasses the per-role route. The persona tells the Lead to pass no `model` to the modeled tool and never to fall back because it is unsure about names;
- the settings row was saved under a different `DSH_HOME` than the running host reads. Compare the `settings file:` line printed by `research_team_routes` with `echo $DSH_HOME`.

### The settings page does not appear in Plugins

- The row must be the package root, not `dsh-research-team-preset/settings`.
- The client half needs a DSH restart and a browser refresh after installation.
- Check that the bundle is enabled in the profile.

### Team tools are missing

Enable [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) in the same profile and restart. The installer does not prompt for it.

### A work item is missing from the sidebar

The Research panel reads the work items from `.research/worklog/items/`. Register or update an item with `research_worklog`; the panel picks it up within five seconds.

### `spawn_teammate_with_model` is unavailable

The submodule wraps an internal subagent service. A DSH upgrade can change the activation shape. Check the failure text; if the wrapper cannot install, set `research-modeled-teammates.enabled: false`, restart, and use the profile's delegation tool.

### The preset is not listed

Confirm the bundle is installed and enabled, restart DSH, and open a new session. Preset declarations load at startup.

### `research_project` cannot resolve the workspace

Open the working directory as a DSH project/workspace in the GUI or pass a known project; the tool does not guess.

## Known limitations

- The per-role model routing is an internal service wrapper, not an official Agent Teams extension. DSH upgrades may break it; the fallback is documented above.
- Profile-level dependencies are not installed or enabled automatically. This repository documents them but does not manage them.
- Team model profiles live in a standalone JSON file under `$DSH_HOME`; they are not part of DSH's standard config export/backup. Copy the file if you move machines.
- The model menu is a native `<select>` with provider groups, not a searchable custom picker.
- The mode does not auto-spawn eight teammates on session start. The Lead creates roles as the task requires.
- The mode never initializes a repository inside an existing repository, and it never commits the repository scaffold on its own.
- Members may use one subagent layer; deeper delegation is intentionally disabled.

## License

MIT. See [LICENSE](LICENSE).

## Acknowledgements

Built on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) and [Cordis](https://github.com/cordiverse/cordis). The preset records its work in the project worklog; team tools come from the official Agent Teams profile bundle. Thanks to the plugin authors and everyone who tests the mode on real research projects.

Contributing and internal development notes live in [DEVELOPMENT.md](DEVELOPMENT.md).
