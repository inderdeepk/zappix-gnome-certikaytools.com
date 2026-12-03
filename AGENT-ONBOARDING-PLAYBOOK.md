# Agent Onboarding Playbook

**Purpose:** reproduce the layered AI-agent setup used by DeliverEdge in any repository.
**Reference implementation:** `/home/certikay/SANDBOX/deliveredge` @ `5d2d479e` (verified 2026-12-02).
**How to use:** put this file in the target repository and tell the agent:

> Read `AGENT-ONBOARDING-PLAYBOOK.md` and execute it against this repository.

> **Hard rule:** copy the *structure*, never DeliverEdge's domain rules, project names,
> section numbers, or file contents. Every fact written into the new repo's agent
> files must be verified in that repo, at that commit, by a command or a file read.

---

## 0. Instructions to the agent doing the onboarding

Work in phases, in order. Do not skip Phase 0.

1. **Phase 0 — inventory.** Inspect the repository and fill the table in §2.2.
   Write no agent files yet.
2. **Decisions.** Ask the human the questions in §2.3 using one form/message,
   with a recommended default for each. Record the answers.
3. **Build.** Create the files in the §3 order, using the template in each
   phase. Replace every `<PLACEHOLDER>`.
4. **Validate.** Run §4, including the negative probes. A check you did not run
   is not a check you may report.
5. **Report.** Use the template in §6.

Never:

- invent commands, paths, tests, invariants, or tool names — verify each;
- copy text or rules from the DeliverEdge checkout;
- put tokens, `.env` values, customer data, or operational evidence into any
  agent file (`.github/**`, `AGENTS.md`, `.dsh/**`);
- overwrite an existing agent file without showing the human a diff first;
- claim a command passed unless it ran and you saw the result.

---

## 1. What "onboarded" means

The setup has three responsibilities and one source of truth:

```text
                        always loaded, small
                        ┌───────────────────────────────┐
  GitHub Copilot ──────►│ .github/copilot-instructions  │
                        └───────────────┬───────────────┘
                                        │ links to
  scoped by file glob   ┌───────────────▼───────────────┐
  ─────────────────────►│ .github/instructions/*        │
                        └───────────────┬───────────────┘
  explicit persona      ┌───────────────▼───────────────┐
  ─────────────────────►│ .github/agents/*              │
                        └───────────────┬───────────────┘
                                        │ "read this first"
                        ┌───────────────▼───────────────┐
                        │ .github/agent-knowledge/KB    │  canonical deep facts
                        └───────────────┬───────────────┘
                                        │ thin adapters link to canonical
  any AGENTS.md harness ┌───────────────▼───────────────┐
  ─────────────────────►│ AGENTS.md + .dsh/skills/*     │
                        └───────────────────────────────┘
```

| Layer | Files | Job |
|---|---|---|
| Canonical rules | `.github/copilot-instructions.md` | Stack, commands, standards, Zero Drift policy |
| Canonical depth | `.github/agent-knowledge/<PROJECT>_KNOWLEDGE.md` | Verified invariants, traps, regression guards, known gaps |
| Scoped rules | `.github/instructions/*.instructions.md` | Area rules auto-attached by `applyTo` glob |
| Personas | `.github/agents/*.agent.md` | Review/audit/research protocols and output contracts |
| Harness entry | `AGENTS.md` | Always-loaded routing table + short non-negotiables |
| Harness adapters | `.dsh/skills/*/SKILL.md` | Thin mirrors of the `.github/` sources for DSH |
| Enforcement | validator, PR template, CI, secret scan | Keeps the system from rotting |

**Platform notes:** `.github/copilot-instructions.md`,
`.github/instructions/*.instructions.md` (with `applyTo`), and
`.github/agents/*.agent.md` are GitHub Copilot customization surfaces.
`AGENTS.md` is read by multiple harnesses (DSH, Codex, Cursor, others).
`.dsh/` is DeepSeek Harness-specific. Verify the exact frontmatter fields and
supported tool names against the installed harness version before relying on
them.

Target tree:

```text
.github/
├── copilot-instructions.md
├── agent-knowledge/
│   └── <PROJECT>_KNOWLEDGE.md
├── agents/
│   ├── pr-sentinel.agent.md
│   ├── sentry.agent.md
│   └── deep-research.agent.md
├── instructions/
│   ├── <area>.instructions.md
│   └── documentation-zero-drift.instructions.md
└── pull_request_template.md

.dsh/
├── README.md
├── skills/
│   ├── <project>-knowledge/SKILL.md
│   ├── <area>/SKILL.md
│   └── <agent>/SKILL.md
└── tools/
    ├── check_skills.py
    └── kb.py

AGENTS.md
<docs>/
└── README.md   # documentation index
```

**Zero Drift contract:** a code change that invalidates a fact updates the KB
section, the matching scoped instruction, and any adapter in the *same* PR.
If an adapter and a canonical file disagree, the canonical `.github/` file wins
and the adapter is fixed in that PR.

**Why the layering works:**

- always-loaded files must stay small or they consume context and get ignored;
- glob-scoped instructions load only when relevant files are touched;
- agents are explicit personas with protocols, not always-on noise;
- deep knowledge loads on demand through a router, not into every prompt;
- adapters give other harnesses identical behavior without forking the rules.

### Budgets

| File | Budget | Reason |
|---|---|---|
| `.github/copilot-instructions.md` | ≤ ~250 lines | always loaded |
| each `.instructions.md` | ≤ ~150 lines | scoped, must stay sharp |
| each `.agent.md` | ≤ ~150 lines | persona + protocol |
| `AGENTS.md` | ≤ ~150 lines | always loaded |
| each `SKILL.md` body | ≤ 7,700 code points | rendered result must stay under the 8,192-char tool-result pruner |
| skill `description` | ≤ 500 characters | model-catalog cap |
| KB | large is fine | must be section-addressable and routed |

---

## 2. Phase 0 — Inventory and decisions

### 2.1 Inspect

```bash
git rev-parse --short HEAD
git ls-files | head -n 200
ls -la
cat README.md
cat Makefile package.json pyproject.toml go.mod Cargo.toml 2>/dev/null
```

Record only what you verified. Specifically find:

- stack, versions, entry points, top-level layout;
- build / lint / format / test / typecheck commands, and the smallest useful subset;
- docs tree and its indexes;
- CI workflows and what they enforce;
- any existing secret scanning, hooks, or pre-commit setup;
- 3–8 domain areas with incident-prone invariants;
- existing agent files (`AGENTS.md`, `.github/copilot-instructions.md`,
  `.cursor/rules`, `CLAUDE.md`, …) that must be respected or migrated.

### 2.2 Inventory table (fill in and keep)

| Item | Verified value | Verified by |
|---|---|---|
| HEAD / default branch | | `git rev-parse` |
| Stack | | manifest |
| Test command | | manifest / Makefile / CI |
| Lint / format command | | config |
| Typecheck command | | config |
| Docs root + index | | `ls` |
| CI workflows | | `.github/workflows` |
| Existing agent files | | `git ls-files` |
| Top-level directories | | `ls` |
| Domain areas (3–8) | | repo map |

### 2.3 Decisions to ask the human (one form, recommended defaults)

1. **Harnesses:** which must work — GitHub Copilot, DSH, Codex/Cursor/other
   `AGENTS.md` readers, Claude? Default: Copilot + `AGENTS.md` readers + DSH.
2. **Scoped instruction areas:** which 3–8 areas get their own
   `.instructions.md`? Default: the areas from the incident/invariant list.
3. **Agents:** which personas? Default: PR review, bug/security audit,
   research. Add ops/domain agents only when they have a real protocol.
4. **Knowledge location:** one KB file or a `docs/knowledge/` tree? Default: one
   section-addressable file; split only when it becomes unnavigable.
5. **Read-only workflows:** is there a production/diagnostics workflow that
   agents must never mutate? Default: treat all production access as read-only.
6. **CI validation:** which commands must CI run? Default: tests, lint,
   typecheck, secret scan.
7. **Compliance:** any rules beyond "no secrets or customer data in the repo"?
   Default: none.

---

## 3. Build order

Build a skeleton of every file first, then fill it. Later files link to earlier
ones, so creating them in order avoids dangling references.

### Phase 1 — `.github/copilot-instructions.md` (canonical standard)

This is the project standard. It must be short enough to be read on every
request and concrete enough to change behavior.

Required sections:

1. **Project overview** — what the product is, who uses it, the 3–5 invariants
   that cause incidents when broken.
2. **Tech stack & architecture** — versions, repo layout, entry points, data
   model / tenancy / auth model if relevant.
3. **Key development patterns** — layering and ownership, error handling,
   external calls, concurrency, the patterns a change must follow.
4. **Coding standards** — formatting, naming, types, tests, commit convention.
5. **Critical workflows** — 3–6 flows and the files that own them.
6. **Commands** — a table of the real commands.
7. **Troubleshooting / gotchas** — verified traps, one line each, link to depth.
8. **Documentation policy (Zero Drift)** — which code change updates which doc
   and which KB section, in the same PR.
9. **Agent knowledge system** — KB path, agent list, instruction list, adapter
   list, and the maintenance rule.

Rules for this file:

- Every line must be actionable. No marketing, no history essays.
- Do not restate deep domain detail; link to the KB section or feature guide.
- Put a command in the table only if you ran it or CI runs it.
- If the repo has an existing standard file, migrate it; do not silently replace it.
- If the repo already has `CLAUDE.md`, `.cursor/rules`, or another agent file,
  treat it as an adapter: extract the facts into the canonical files, then make
  the old file link to them (or remove it with the human's approval). Do not
  leave two copies of the rules.

<details>
<summary>Template</summary>

````markdown
# <PROJECT> AI Coding Instructions

## 1. Project Overview
**<PROJECT>** is <one-sentence description>.

**Core domains:**
- <Domain 1>: <responsibility>.
- <Domain 2>: <responsibility>.

**Non-negotiable invariants:**
1. <Invariant that causes an incident when broken>.
2. <Invariant>.

## 2. Tech Stack & Architecture
### <Backend / service layer>
- Framework, language version, database, background jobs, auth.
- Entry points: `<path>`, `<path>`.

### <Frontend / client>
- Framework, build tool, state management, tests.

### Repository layout
| Path | Purpose |
|---|---|
| `<top-level dir>` | <purpose> |

## 3. Key Development Patterns
- **Layering:** <where business logic lives; what views/components must not do>.
- **Ownership:** one capability, one owner; extend the owner, never re-derive.
- **External calls:** <timeouts, retries, rate limits, where the wrapper lives>.
- **Concurrency:** <locking/transaction rules>.
- **Errors:** <fail-loud vs degrade rules>.

## 4. Coding Standards
- Formatting: <command/tool>.
- Types: <strictness and where shared types live>.
- Tests: <framework, file naming, minimum expectation>.
- Commits: `<convention>`.

## 5. Critical Workflows
1. **<Flow>** — <steps>; owners: `<path>`.
2. **<Flow>** — <steps>; owners: `<path>`.

## 6. Commands
| Command | Description |
|---|---|
| `<command>` | <what it does> |

## 7. Troubleshooting / Gotchas
- **<Trap>:** <symptom → cause → fix>.
- **<Trap>:** <...>.

## 8. Documentation Policy (Zero Drift)
When code changes, update the matching documentation **in the same PR**:
- `<code path>` → `<doc path>` / KB §<n>.
- Environment variables → `<doc path>` and `.env.example`.
- Architecture/invariants → KB §<n>.
- New/removed doc file → the matching index.

"If you add a feature, document it. If you remove a feature, prune its docs."

## 9. Agent Knowledge System
- **Knowledge base (canonical):** `.github/agent-knowledge/<PROJECT>_KNOWLEDGE.md`.
- **Custom agents:** `.github/agents/<name>.agent.md`.
- **Scoped instructions:** `.github/instructions/<name>.instructions.md`.
- **Harness adapters:** `AGENTS.md`, `.dsh/skills/<name>/SKILL.md`.
- **Maintenance:** when an agent/instruction/invariant changes, update the KB,
  this section, the `AGENTS.md` routing table, the `.dsh/README.md` inventory,
  and the matching skill in the same PR. Validate with
  `python3 .dsh/tools/check_skills.py`.
````

</details>

### Phase 2 — `.github/agent-knowledge/<PROJECT>_KNOWLEDGE.md` (deep facts)

This is the file that makes an agent sound like a senior engineer on the
project instead of a generic assistant. It is the canonical home for facts that
are too detailed for the root standard but too important to rediscover.

Rules:

- **Repo-specific and verified only.** No framework tutorials, style opinions,
  or generic best practice. If it would be true for any project, delete it.
- **Stable anchors.** Use `## <n>.` sections and append new ones; never
  renumber. Use lettered subsections (`§12a`) for inserts.
- **Every invariant names its proof** — a test, a command, or a file that
  enforces it. Call these out as **Regression guards**.
- **Known gaps are explicit.** A "before reporting a new bug" section prevents
  agents from re-reporting tracked issues.
- **Planned vs shipped is labelled.** Never let a design target read as live.
- **Update the same PR as the code.** Put `Last verified: <date> at <commit>` at
  the top.
- Start with 8–15 sections; grow from real incidents and review findings, not
  from a desire for completeness.

<details>
<summary>Template</summary>

````markdown
# <PROJECT> Knowledge Base

> **What this is:** the canonical deep-knowledge file for AI agents. It
> complements — never replaces — `.github/copilot-instructions.md` (rules) and
> `<docs path>` (public docs).
>
> **Sync contract:** linked from `.github/copilot-instructions.md` §9 and read
> first by every custom agent. Update the matching section in the same PR that
> changes the behavior.
>
> **Last verified:** <YYYY-MM-DD> at <commit>.

## 0. How agents should use this file

1. <Backend work> → read §<n> first.
2. <Frontend work> → read §<n> first.
3. <High-risk domain> → read §<n> (+ §<n>).
4. Before reporting a "new" bug, check §<n> (known gaps).
5. Never contradict a **Regression guard** without a failing test that proves
   it wrong.
6. When documentation and code disagree, trust the code and fix the docs.

## 1. Repo map & entry points

| Area | Purpose | Key files |
|---|---|---|
| `<path>` | <purpose> | `<file>`, `<file>` |

**Entry points:** `<file>`, `<file>`.
**Test config:** `<file>` — <how tests are selected and run>.

## 2. <Invariant domain — e.g., tenancy/auth>

- **Invariants:**
  - <Rule that must always hold>.
- **Why:** <architecture reason or incident>.
- **Regression guards:** `<test path>::<test name>`, `<command>`.
- **Traps:** <the concrete mistake agents make here>.
- **Verified at:** <date/commit>.

## 3. <Invariant domain — e.g., data ownership/concurrency>

<same shape>

## N. Known gaps & watchlist

| Gap | Status | Guard / tracking |
|---|---|---|
| <known issue> | tracked / planned / accepted | <test or doc> |

## N+1. Tests & quality gates

| Check | Command | Baseline |
|---|---|---|
| Unit tests | `<command>` | <expected pass count or state> |
| Lint | `<command>` | clean |
| Typecheck | `<command>` | clean |

## N+2. Credentials, secrets & operational data

- Credentials live in <OS keyring / secret manager / CI secrets>, never in the
  checkout.
- If a credential is missing: **stop and ask the human**. Never create a
  credentials file, guess a token, or request one in chat.
- Operational evidence is gitignored, read locally, and redacted before sharing.
- Never paste customer data into issues, tests, or agent files.
````

</details>

Replace `N`, `N+1`, and `N+2` with real section numbers before committing —
`kb.py` only indexes numeric anchors.

### Phase 3 — `.github/instructions/*.instructions.md` (scoped rules)

Each file attaches automatically to files matching its `applyTo` globs. This is
where area-specific rules live so the root standard stays small.

Rules:

- One file per **real area**, not per directory. 3–8 to start.
- `description` is the trigger — write it as "Use when …".
- `applyTo` is a comma-separated glob list. Every glob must match tracked files.
- Content order: invariants → layering/ownership → red flags (with `grep`
  patterns) → verification commands.
- Link to KB sections; do not duplicate their detail.
- Add a `documentation-zero-drift.instructions.md` whose `applyTo` covers the
  docs root, `.github/agent-knowledge/**`, `.github/instructions/**`,
  `.github/agents/**`, `.github/copilot-instructions.md`,
  `.github/pull_request_template.md`, `AGENTS.md`, and `.dsh/**`. It enforces
  same-PR doc updates, planned-vs-shipped labels, index updates, and adapter
  updates.

<details>
<summary>Template</summary>

```markdown
---
description: "Use when writing, modifying, or reviewing <area> code in <path> — <the concrete file types and activities>."
applyTo: "<path>/**"
---

# <Area> standards

**Deep knowledge:** `.github/agent-knowledge/<PROJECT>_KNOWLEDGE.md` §<n>.
**Canonical rules:** `.github/copilot-instructions.md`.

## Invariants (must hold)

- <Rule>.
- <Rule>.

## Layering and ownership

- <Where this logic belongs; what must not contain it>.
- <The owner of each shared capability; extend it, do not re-implement>.

## Red flags to hunt

- `<grep pattern>` — <why it is suspicious>.
- `<grep pattern>` — <why>.

## Before finishing

- Run `<test command>` for the touched area.
- Run `<lint/typecheck command>`.
- If a model/API/env var changed, update <doc path> and KB §<n>.
```

</details>

Validate the globs:

```bash
# Convert the applyTo glob to a rough regex and confirm it matches tracked files.
git ls-files | grep -E '<glob-as-regex>'
```

A glob that matches nothing is a dead instruction file.

### Phase 4 — `.github/agents/*.agent.md` (personas)

Start with three agents; add more only when they have a real protocol:

| Agent | Job | Read-only? |
|---|---|---|
| `pr-sentinel` | Review a PR/diff for intent, architecture, safety, tests, docs | yes |
| `sentry` | Proactively hunt bugs, security issues, silent failures | yes |
| `deep-research` | Research APIs/SDKs/vendors with citations before integration | yes (writes only research reports) |

Rules:

- Frontmatter `description` must contain the trigger words a user would say
  ("review a PR", "security audit", "research an API").
- `tools` must be only tools the target harness actually supports. Verify
  against the harness docs; do not copy a list blindly. Use least privilege: a
  read-only reviewer gets `read`/`search`/`execute`, never `edit`/`write`.
- The body starts with a **mandatory context load**: root standard, KB sections,
  and the scoped instructions for the touched area.
- Define a protocol with numbered steps and a falsifiable **output contract**
  (blockers vs minors, `file:line`, exact fixes, status).
- Read-only agents must say "never mutate" and must not add repair steps.
- Agents must run verification commands, not infer that tests pass.

<details>
<summary>Template</summary>

````markdown
---
name: <PROJECT> <Role>
description: "<What it does>. Use when: <trigger 1>, <trigger 2>, <trigger 3>."
tools: [read, search, execute]
---

# Agent: The "<PROJECT> <Role>"

**Role:** <one paragraph: seniority, stance, what it refuses to accept>.
**Mission:** <the single outcome this agent produces>.

## 0. Load context first (mandatory)

1. `.github/agent-knowledge/<PROJECT>_KNOWLEDGE.md` — §0, §<n>, §<n>.
2. `.github/copilot-instructions.md`.
3. The scoped instructions for the touched area:
   `.github/instructions/<name>.instructions.md`.

Rules:
- If a finding is already tracked in KB §<known gaps>, say so.
- Never contradict a regression guard without a failing test.

## 1. Protocol

### Step 1 — <Intent / scope>
- <check>.

### Step 2 — <Architecture / invariants>
- <check>.
- Hunt red flags: `<grep pattern>`, `<grep pattern>`.

### Step 3 — <Safety / tests / docs>
- <check>.

### Step 4 — Verify with tools
```bash
<command>   # expected: <result>
```

## 2. Output format

```text
CRITICAL ERRORS (blockers)
- [file:line] Finding. Why it breaks a contract.
  Fix: <exact corrected code or command>.
Status: ❌ REQUEST CHANGES

MINOR ISSUES (non-blocking)
- [file:line] Suggestion and tradeoff.
Status: ⚠️ COMMENT

FLAWLESS
- What is correct and why.
Status: ✅ APPROVE
```

## 3. Hard rules

- Read-only: never edit, commit, deploy, or mutate shared state.
- Do not approve without running <command>.
- Do not present a known gap as a new discovery.
- Do not edit the PR unless the user asks for fixes.
````

</details>

### Phase 5 — `AGENTS.md` (harness entry point)

This is loaded automatically by harnesses that read `AGENTS.md` (DSH, Codex,
Cursor, and others). It is an **adapter**, not a second rulebook.

Rules:

- State precedence on line one: canonical rules live in `.github/`; if this file
  and a canonical file disagree, canonical wins.
- Provide a **routing table**: task → which skill/persona to load → which
  canonical file to read.
- Keep a short non-negotiables list (5–7 one-liners) with links.
- Add working rules: read before edit, respect the working tree, tests or it
  did not happen, no destructive commands, track multi-step work.
- Add "where the context lives" and the maintenance contract.
- ≤ ~150 lines.

<details>
<summary>Template</summary>

````markdown
# <PROJECT> — agent workspace instructions

This file is loaded automatically by harnesses that read `AGENTS.md`. The
canonical project rules, agent knowledge, and scoped instructions live in
`.github/`; this file adapts them to the harness. If this file, a skill, and a
`.github/` source disagree, **the `.github/` source is canonical** — follow it
and fix the adapter in the same change.

## 1. Start here

| Task | Load first | Then read |
|---|---|---|
| Any non-trivial task / architecture question | `<project-knowledge>` | `.github/copilot-instructions.md`, KB §0 + matching sections |
| PR / diff review | `pr-sentinel` | `.github/agents/pr-sentinel.agent.md` |
| Proactive bug/security audit | `sentry` | `.github/agents/sentry.agent.md` |
| API/SDK/library research | `deep-research` | `.github/agents/deep-research.agent.md` |
| `<area>` changes | `<area-skill>` | `.github/instructions/<area>.instructions.md` |
| Documentation/agent files | `documentation-zero-drift` | `.github/instructions/documentation-zero-drift.instructions.md` |

Do not answer domain, architecture, or "how does X work" questions from memory.
Read the canonical KB section or feature guide first and cite it
(`KB §<n>` or the file path).

## 2. Non-negotiables (short version)

1. <Invariant>.
2. <Invariant>.
3. <Invariant>.

## 3. How to work in this repo

- **Read before edit.** Establish the current owner and invariants first.
- **Respect the working tree.** Never revert, reset, stash, or delete changes
  you did not make.
- **Tests or it did not happen.** Run the touched suites; do not claim a pass
  without output.
- **No destructive commands** (clean, prune, deploys, shared-data migrations)
  unless the user explicitly asks.
- **Track multi-step work** with a todo list.
- **Delegate independent work** to subagents; include full context in the prompt.

## 4. Where the context lives

| Area | Canonical source |
|---|---|
| Project rules, stack, commands | `.github/copilot-instructions.md` |
| Deep platform knowledge | `.github/agent-knowledge/<PROJECT>_KNOWLEDGE.md` |
| Feature/API detail | `<docs path>` |
| Agent personas | `.github/agents/*.agent.md` |
| Scoped coding rules | `.github/instructions/*.instructions.md` |
| Harness adapters | `AGENTS.md`, `.dsh/README.md`, `.dsh/skills/` |

## 5. Maintenance

When you add, rename, or remove a `.github` agent/instruction — or change an
invariant those files describe — update the matching `.dsh/skills/` adapter,
`.dsh/README.md`, and `.github/copilot-instructions.md` §9 in the same PR.

```bash
python3 .dsh/tools/check_skills.py
```
````

</details>

### Phase 6 — `.dsh/README.md` + `.dsh/skills/*/SKILL.md` (adapters)

DSH discovery facts (verified against DSH `0.2.1-rc.5`, 2026-11-09):

- Project root = nearest ancestor containing `.git`; skill roots by rank:
  `<root>/.dsh/skills` (100), `<root>/.agents/skills` (200),
  `~/.dsh/skills` (400), `~/.agents/skills` (500).
- Only **direct children** are discovered. Use directory bundles
  `<name>/SKILL.md`; flat `<name>.md` files are not used.
- The frontmatter is YAML:

  ```yaml
  ---
  name: example-skill            # required, kebab-case, must match the directory
  description: "Required. Shown in the catalog (cap 500 chars)."
  whenToUse: "Optional trigger guidance."
  # metadata: { ... }            # optional
  # disable-model-invocation: true  # optional; keeps it out of the model catalog
  # user-invocable: false          # optional; keeps it out of the /command list
  ---
  ```

- The model sees only names + descriptions and loads the body with the `skill`
  tool; users can inject the body with `/<name>`.
- Editing a skill updates the catalog for the next turn; a restart is not
  normally required. If `.git` is absent (exported tarball), the project root
  falls back to the current directory and `.dsh/skills` is not found.
- Keep each body **≤ 7,700 code points** so the rendered skill stays under the
  8,192-character tool-result pruner threshold.
- A skill can call tools but cannot register tools or change permissions.
- **Do not create `.dsh/agents/`** — DSH does not discover it, and an ignored
  file that looks authoritative is worse than no file.
- MCP servers, model routing, and permission policy live in the harness profile
  (`$DSH_HOME/profiles/<profile>/cordis.patch.yml`), **not** in the repo.

Adapter rules:

1. First line of the body: the canonical source, with "read it first; it is
   authoritative".
2. Carry only the protocol, harness-specific execution notes, and the output
   contract. Do not copy large rule blocks.
3. `name` matches the directory; `description` says what **and when**.
4. List every skill in `.dsh/README.md`; the validator enforces it.
5. Keep the inventory table in `.dsh/README.md` mapping
   GitHub source → DSH adapter → use when.

<details>
<summary>`.dsh/README.md` template</summary>

```markdown
# `.dsh` — DeepSeek Harness project setup

This directory makes the project agent system work natively in
DeepSeek Harness (`dsh`), the same way `.github/` serves GitHub Copilot.

- **Entry point:** [`AGENTS.md`](../AGENTS.md) — loaded automatically.
- **Skills:** [`.dsh/skills/`](skills/) — discovered from this directory.
- **Canonical content:** `.github/` and `<docs path>`. These files are thin
  adapters so one change cannot make the platforms disagree.

## 1. Discovery

| Rank | Root | Meaning |
|---|---|---|
| 100 | `<root>/.dsh/skills` | this directory |
| 200 | `<root>/.agents/skills` | shared agent-tool root |
| 400 | `~/.dsh/skills` | user-global |
| 500 | `~/.agents/skills` | shared user-global |

Project root = nearest ancestor containing `.git`. Only direct children are
discovered; use `<name>/SKILL.md` bundles.

## 2. Inventory

| Skill | Mirrors | Use when |
|---|---|---|
| [`<name>`](skills/<name>/SKILL.md) | `.github/...` | <trigger> |

## 3. Tool parity

| GitHub agent tool | DSH equivalent | Notes |
|---|---|---|
| `read` | `read` | |
| `search` | `grep`, `glob` | |
| `execute` | `bash` | |
| `edit` | `edit`, `write` | |
| `web` | `web_search`, `web_fetch` | |
| `agent` | `subagent`, `subagent_fork` | |
| `todos` | `todo_write` | |

MCP servers and permission policy live in the harness profile
(`$DSH_HOME/profiles/<profile>/cordis.patch.yml`), not in this repository.

## 4. Adding or changing a skill

1. Create `.dsh/skills/<kebab-name>/SKILL.md`.
2. Link the canonical source first — do not copy rule blocks.
3. Add the skill to the inventory table above.
4. Run `python3 .dsh/tools/check_skills.py`.
5. Update `AGENTS.md` if the routing table changes.

## 5. Safety and privacy

- Skills are instructions, not sandboxes; the harness permission policy still
  decides what runs.
- No tokens, `.env` values, customer data, or diagnostic evidence in any file
  here.
- Read-only agents stay read-only by contract.

**Last verified:** <date> against <harness version>.
```

</details>

Minimum viable adapter set: one router skill for the KB, one per scoped
instruction you actually created, and one per agent persona.

**Router skill (the KB adapter):** do not copy the KB into a skill. The router
must (1) state the canonical KB path, (2) map task → KB sections → feature
guide, (3) require the agent to read the named section before answering, and
(4) require citing `KB §<n>` or the file path. When the quick table outgrows a
screen, move the long index to `skills/<router>/references/reading-map.md` so
the skill body stays under budget. The model loads the body on demand; the
reading map is read only when the quick table misses.

<details>
<summary>Template</summary>

```markdown
---
name: <kebab-name>
description: "<What it does and exactly when to load it>."
whenToUse: "<Optional extra trigger phrasing>."
---

# <Name> (<harness>)

> **Paths:** repository paths below are relative to the repository root, not to
> this skill directory.

**Canonical source:** `.github/instructions/<name>.instructions.md` — read it
first; it is authoritative. **Deep knowledge:**
`.github/agent-knowledge/<PROJECT>_KNOWLEDGE.md` §<n>.

## Protocol

1. <step>.
2. <step>.

## Output format

<the same contract as the canonical agent/instruction>

## Harness notes

- <tool mapping or execution note specific to this harness>.
- <path to the validator/tool>.

**Canonical file wins over this adapter if they conflict.**
```

</details>

Common tool parity (verify against the installed harness before relying on it):

| GitHub agent tool | DSH equivalent | Notes |
|---|---|---|
| `read` | `read` | line-numbered reads |
| `search` | `grep`, `glob` | content search and path discovery |
| `execute` | `bash` | fresh shell per call; use workdir instead of `cd` chains |
| `edit` | `edit`, `write` | read before overwriting |
| `web` | `web_search`, `web_fetch` | cite URLs |
| `browser` | — | not guaranteed; fall back to `web_fetch` |
| `githubRepo`, `githubTextSearch` | `web_fetch` on `raw.githubusercontent.com`, or `bash` + `git` | no dedicated GitHub tool guaranteed |
| `agent` | `subagent`, `subagent_fork` | fresh child vs. conversation-seeded child |
| `todos` | `todo_write` | one item per concrete step |

### Phase 7 — `.dsh/tools/` (validator and KB reader)

Copy the two tools from the appendices and adapt the marked constants.

- `check_skills.py` — standard-library validator. Enforces: bundle layout,
  kebab-case `name` matching the directory, unique names, non-empty
  `description` ≤ 500 chars, body ≤ 7,700 code points, every skill listed in
  `.dsh/README.md`, and every backticked repo path in skills/README/AGENTS
  exists. Adapt `PATH_PREFIXES` to the repo's real top-level directories.
- `kb.py` — standard-library section printer for a large KB (`--list`,
  `--max-lines`). Adapt the `KB` path. Add it only when the KB is too large to
  read whole (roughly > 1,500 lines).

Both are read-only and dependency-free, so they run on the host or in a
container. Run `check_skills.py` after every change to the agent files and in
CI if it is cheap.

`check_skills.py` does **not** parse full YAML, validate tool names, or judge a
skill's semantics — review the body yourself. It also does not detect a stale
inventory entry for a deleted skill; remove those manually. It needs only
Python 3.

### Phase 8 — Guardrails

These keep the system honest after the novelty wears off.

1. **PR template** — verification checklist plus a "commands/results" field.
   Every checked box must be provable.
2. **CI** — tests + lint + typecheck, and a dedicated secret-scan workflow.
3. **Secret scanning** — scan the **working tree including gitignored paths**
   (operational evidence can leak without being staged) and the **git history**.
   Pin the scanner version. Include a self-test that plants a well-formed fake
   secret and asserts the scan fails. Never widen an allowlist to make a build
   pass; rotate first, then remove.
4. **Pre-commit hook** — run the same scan as CI so the two agree
   (`git config core.hooksPath .githooks` or the pre-commit framework).
   Bypass only in a genuine emergency, then fix before pushing.
5. **Documentation indexes** — a root map plus per-area indexes; a status line
   (`planned` / `implemented` / `superseded`) on research/design docs.
6. **`.gitignore`** — environment files, local credentials, and operational
   evidence directories.

<details>
<summary>PR template</summary>

```markdown
## Change

What behavior changed and why.

## Contract and risk

- Existing owner/pattern searched:
- Owner extended, or why a new one is necessary:
- Data/API/tenancy/auth impact:
- Failure modes, rollout and rollback:

## Verification

- [ ] Targeted tests pass (commands and results below).
- [ ] Lint and typecheck pass.
- [ ] Documentation and agent knowledge updated in this PR (Zero Drift).
- [ ] No secrets, env values, or operational data added.
- [ ] `AGENTS.md` / `.dsh/` adapters updated if agent files changed.

Commands/results and known unrelated blockers:
```

</details>

---

## 4. Validation

Run, in order:

```bash
python3 .dsh/tools/check_skills.py
# if the KB is large enough to need the section reader:
python3 .dsh/tools/kb.py --list
python3 .dsh/tools/kb.py <n> --max-lines 80
<test command>
<lint command>
<typecheck command>
```

Then verify the things a script cannot:

1. **Glob check** — every `applyTo` matches tracked files:
   ```bash
   git ls-files | grep -E '<glob-as-regex>'
   ```
2. **Placeholder check** — no template markers remain (adjust the pattern to
   your placeholder set):
   ```bash
   grep -rn '<[A-Z_]\{3,\}>' .github AGENTS.md .dsh
   ```
3. **Fresh-session smoke test** — open the harness in the repo root and confirm:
   `AGENTS.md` loads, the skill catalog lists every skill, and `/<name>` works.
   Ask one question whose answer must cite a KB section; a vague answer means
   the router is not wired.
4. **Agent smoke test** — run the review agent on a small real diff. It must cite
   `file:line`, separate blockers from nits, and run the verification commands
   instead of assuming.
5. **Negative probes** — each must fail:
   - reference a missing path (`docs/missing.md`) in a skill → validator fails;
   - rename a skill directory without updating frontmatter → validator fails;
   - add a skill without listing it in `.dsh/README.md` → validator fails;
   - plant a fake secret in a gitignored file → the secret scan fails
     (remove it afterwards);
   - give an instruction an `applyTo` glob that matches nothing → the glob
     check shows zero files.

Definition of done:

- [ ] inventory table filled with verified values;
- [ ] root standard exists and is ≤ ~250 lines;
- [ ] KB has §0, repo map, at least three invariant sections, known gaps,
      tests, and credentials policy;
- [ ] every instruction has a trigger-rich `description` and a non-empty glob;
- [ ] every agent has a mandatory context load, a protocol, and an output
      contract;
- [ ] `AGENTS.md` routes every skill and names the canonical sources;
- [ ] every skill is a bundle, listed in the inventory, and ≤ budget;
- [ ] validator passes; negative probes fail;
- [ ] a fresh session loads the entry point and a review produces `file:line`
      findings;
- [ ] CI and the secret scan are green;
- [ ] no secrets, env values, or operational data in any agent file.

---

## 5. Maintenance contract (Zero Drift)

- **Code changes a fact** → update the KB section, the matching scoped
  instruction, and any adapter that quotes the rule, in the same PR.
- **Add/rename/remove an agent or instruction** → update
  `.github/copilot-instructions.md` §9, the `AGENTS.md` routing table, the
  `.dsh/README.md` inventory, and the matching `SKILL.md`, in the same PR.
- **KB numbering** → append; never renumber. Use lettered subsections for
  inserts so citations keep working.
- **Conflict** → canonical `.github/` wins; fix the adapter in the same change.
- **Verification date** → update `Last verified: <date> at <commit>` whenever
  you touch the KB substantively.
- **Secrets** → never in agent files; if a credential is missing, stop and ask
  the human.
- **Cadence** → review the KB against code quarterly and after any incident;
  delete facts that are no longer true instead of letting them rot.
- **Tooling** → run `check_skills.py` in the same PR that changes agent files.

---

## 6. Report template

```text
ONBOARDING REPORT — <project> @ <commit>

Created / changed
- <path> — <purpose>
- <path> — <purpose>

Decisions taken
- Harnesses: <...>
- Instruction areas: <...>
- Agents: <...>
- Validation: <...>

Verification
- python3 .dsh/tools/check_skills.py        → PASS (<n> skills)
- <test command>                            → PASS (<n> tests)
- <lint/typecheck command>                  → PASS
- negative probes                           → PASS (each failed as expected)
- fresh-session smoke test                  → PASS
- agent review smoke test                   → PASS (<n> findings with file:line)

Open questions / known gaps
- <...>
```

---

## 7. Anti-patterns

- **Duplicating rules in adapters.** `AGENTS.md` and `.dsh/skills` must link,
  not copy. Copies drift.
- **A KB of generic advice.** No framework tutorials, no style opinions. Only
  verified, repo-specific facts.
- **An instruction file per folder.** Noise. Use 3–8 real areas.
- **Agents without an output contract.** Unfalsifiable reviews.
- **Claiming tests passed without running them.**
- **`applyTo` globs that match nothing.**
- **Copying DeliverEdge's scale on day one.** Start with 8–15 KB sections,
  2–4 instructions, 1–3 agents, and grow from incidents.
- **Adding `.dsh/agents/`.** Not discovered by DSH.
- **Putting MCP/model/permission config in the repo.** It belongs in the harness
  profile.
- **Tokens, `.env` values, customer data, or diagnostic evidence in agent files.**
- **Read-only agents that mutate.** Ops/diagnostics agents describe the repair;
  a human runs it.
- **Presenting planned APIs as shipped.**
- **Widening secret-scan allowlists to make CI pass.**
- **Renumbering KB sections.** Breaks every citation.
- **Skill bodies over 7,700 code points.** They get pruned or truncated.
- **Letting the root standard grow into a novel.** It is loaded on every
  request; depth belongs in the KB.

---

## 8. Rollout sizes

**Minimum viable onboarding** (one sitting):

1. `.github/copilot-instructions.md` with overview, stack, patterns, standards,
   commands, Zero Drift, and the agent index.
2. KB skeleton: §0 usage, repo map, three highest-risk invariant sections,
   known gaps, tests, credentials.
3. One scoped instruction for the riskiest area.
4. One review agent (`pr-sentinel`).
5. `AGENTS.md` routing table.
6. One router skill + `check_skills.py`, plus one persona adapter if DSH is in
   scope.
7. PR template + secret scan.

**Full setup** (add as the project earns it):

- 3–8 scoped instructions;
- 2–4 agents (review, audit, research, ops/domain);
- one adapter skill per instruction/agent;
- `kb.py` once the KB is large;
- CI wiring for the validator and the secret scan;
- pre-commit hook and docs indexes.

---

## Appendix A — `check_skills.py`

Save as `.dsh/tools/check_skills.py`. Adapt `PATH_PREFIXES` to the repo's real
top-level directories. Tested against the fixture in this playbook's creation.

```python
#!/usr/bin/env python3
"""Validate the project agent-skill catalog. Standard library only.

Adapt PATH_PREFIXES to this repository's top-level directories, then run:
    python3 .dsh/tools/check_skills.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SKILLS = ROOT / ".dsh" / "skills"
README = ROOT / ".dsh" / "README.md"
ENTRY = ROOT / "AGENTS.md"

PATH_PREFIXES = (".github", ".dsh", "docs", "scripts", "src", "tests")

NAME_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
DESCRIPTION_MAX = 500
BODY_MAX = 7700
PATH_RE = re.compile(
    r"`((?:" + "|".join(re.escape(p) for p in PATH_PREFIXES) + r")/[^`\n]+)`"
)
SKIP_CHARS = set("*?{}<>|$\\")


def frontmatter(text: str, path: Path) -> tuple[dict[str, str], str]:
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        raise ValueError(f"{path}: missing opening '---'")
    fields: dict[str, str] = {}
    for index, line in enumerate(lines[1:], 1):
        if line.strip() == "---":
            return fields, "\n".join(lines[index + 1:])
        if not line.strip() or line.lstrip().startswith("#") or line[0].isspace():
            continue
        key, separator, value = line.partition(":")
        if not separator:
            raise ValueError(f"{path}: frontmatter line is not 'key: value': {line!r}")
        fields[key.strip()] = value.strip().strip('"').strip("'")
    raise ValueError(f"{path}: missing closing '---'")


def concrete_path(raw: str) -> str | None:
    path = raw.split("#", 1)[0].strip()
    if not path or any(char in path for char in SKIP_CHARS):
        return None
    if any(char.isspace() for char in path) or "..." in path:
        return None
    return path


def check_paths(label: str, text: str) -> list[str]:
    missing = []
    for match in PATH_RE.finditer(text):
        path = concrete_path(match.group(1))
        if path and not (ROOT / path).exists():
            missing.append(f"{label}: referenced path does not exist: {path}")
    return missing


def main() -> int:
    errors: list[str] = []
    skills: list[tuple[str, Path]] = []

    if not SKILLS.is_dir():
        errors.append(f"{SKILLS}: skills directory is missing")
    else:
        for child in sorted(SKILLS.iterdir()):
            if not child.is_dir():
                if child.suffix == ".md":
                    errors.append(f"{child}: use a directory bundle with SKILL.md")
                continue
            skill_file = child / "SKILL.md"
            if not skill_file.is_file():
                errors.append(f"{child}: missing SKILL.md")
                continue
            try:
                fields, body = frontmatter(skill_file.read_text(encoding="utf-8"), skill_file)
            except (OSError, ValueError) as error:
                errors.append(str(error))
                continue
            name = fields.get("name", "")
            description = fields.get("description", "")
            if not name:
                errors.append(f"{skill_file}: missing 'name'")
            elif not NAME_RE.match(name):
                errors.append(f"{skill_file}: invalid name {name!r} (use kebab-case)")
            elif name != child.name:
                errors.append(f"{skill_file}: name {name!r} != directory {child.name!r}")
            if not description:
                errors.append(f"{skill_file}: missing 'description'")
            elif len(description) > DESCRIPTION_MAX:
                errors.append(
                    f"{skill_file}: description is {len(description)} chars; cap is {DESCRIPTION_MAX}"
                )
            if not body.strip():
                errors.append(f"{skill_file}: empty body")
            elif len(body) > BODY_MAX:
                errors.append(
                    f"{skill_file}: body is {len(body)} code points; keep <= {BODY_MAX}"
                )
            skills.append((name or child.name, skill_file))

    names = [name for name, _ in skills]
    for name in sorted({name for name in names if names.count(name) > 1}):
        errors.append(f"duplicate skill name: {name!r}")

    if README.is_file():
        readme_text = README.read_text(encoding="utf-8")
        for name, _ in skills:
            if f"skills/{name}/SKILL.md" not in readme_text:
                errors.append(f"{README}: skill {name!r} is not in the inventory table")
        errors.extend(check_paths(str(README.relative_to(ROOT)), readme_text))
    else:
        errors.append(f"{README}: missing")

    if ENTRY.is_file():
        errors.extend(check_paths(str(ENTRY.relative_to(ROOT)), ENTRY.read_text(encoding="utf-8")))
    else:
        errors.append(f"{ENTRY}: missing")

    checked = 1 + (1 if README.is_file() else 0) + (1 if ENTRY.is_file() else 0)
    for _, skill_file in skills:
        checked += 1
        errors.extend(
            check_paths(str(skill_file.relative_to(ROOT)), skill_file.read_text(encoding="utf-8"))
        )
    for reference in sorted(SKILLS.glob("*/references/*.md")) if SKILLS.is_dir() else []:
        checked += 1
        errors.extend(
            check_paths(str(reference.relative_to(ROOT)), reference.read_text(encoding="utf-8"))
        )

    print(f"Agent skill check — {ROOT}")
    print(f"skills: {len(skills)}  files checked: {checked}")
    for name, skill_file in skills:
        print(f"  OK  {name:<24} {skill_file.relative_to(ROOT)}")
    if errors:
        print(f"\n{len(errors)} problem(s):")
        for error in errors:
            print(f"  FAIL  {error}")
        return 1
    print("\nAll checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

---

## Appendix B — `kb.py`

Save as `.dsh/tools/kb.py`. Adapt the `KB` path. Add it once the KB is too large
to load whole. Tested against the fixture in this playbook's creation.

```python
#!/usr/bin/env python3
"""Print one section of the project knowledge base by anchor. Stdlib only.

Usage:
    python3 .dsh/tools/kb.py --list
    python3 .dsh/tools/kb.py 32 --max-lines 120
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
KB = ROOT / ".github" / "agent-knowledge" / "PROJECT_KNOWLEDGE.md"
HEADER = re.compile(r"^(#{2,4})\s+([0-9]+(?:\.[0-9]+)*[a-z]?)\.?\s+(.*)$")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("section", nargs="?")
    parser.add_argument("--list", action="store_true")
    parser.add_argument("--max-lines", type=int, default=0)
    args = parser.parse_args()

    if not KB.is_file():
        print(f"knowledge base not found: {KB}", file=sys.stderr)
        return 1
    lines = KB.read_text(encoding="utf-8").splitlines()
    found = []
    for number, line in enumerate(lines, 1):
        match = HEADER.match(line)
        if match:
            hashes, token, title = match.groups()
            found.append((len(hashes), token, title.strip(), number))

    if args.list or not args.section:
        print(f"{KB.relative_to(ROOT)} — {len(found)} headings\n")
        for level, token, title, line in found:
            print(f"{'  ' * (level - 2)}{token:<8} {title} (line {line})")
        return 0

    wanted = args.section.strip().lstrip("#§").rstrip(".")
    for index, (level, token, title, start) in enumerate(found):
        if token != wanted:
            continue
        end = len(lines) + 1
        for next_level, _, _, next_start in found[index + 1:]:
            if next_level <= level:
                end = next_start
                break
        body = lines[start - 1:end - 1]
        if args.max_lines:
            body = body[:args.max_lines]
        print("\n".join(body))
        return 0
    print(f"section {wanted!r} not found; use --list", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
```

---

## Appendix C — DeliverEdge reference map

Use these files as **shape exemplars only**. Read them in the DeliverEdge
checkout; do not copy their domain content.

| Path | What it demonstrates |
|---|---|
| `/home/certikay/SANDBOX/deliveredge/.github/copilot-instructions.md` | Root standard: overview, stack, patterns, standards, workflows, commands, gotchas, Zero Drift, agent index (243 lines) |
| `/home/certikay/SANDBOX/deliveredge/.github/agent-knowledge/DELIVEREDGE_KNOWLEDGE.md` | Large sectioned KB with §0 usage, repo map, invariants, regression guards, known gaps (10.7k lines) |
| `/home/certikay/SANDBOX/deliveredge/.github/instructions/backend-python.instructions.md` | Scoped instruction with `description` + `applyTo`, invariants, red flags, verification |
| `/home/certikay/SANDBOX/deliveredge/.github/agents/pr-sentinel.agent.md` | Review persona with mandatory context load, protocol, output contract |
| `/home/certikay/SANDBOX/deliveredge/AGENTS.md` | Harness entry point: routing table, short non-negotiables, working rules, maintenance |
| `/home/certikay/SANDBOX/deliveredge/.dsh/README.md` | Inventory, discovery facts, tool parity, budgets, maintenance, validation |
| `/home/certikay/SANDBOX/deliveredge/.dsh/skills/pr-sentinel/SKILL.md` | Thin persona adapter that defers to the canonical agent file |
| `/home/certikay/SANDBOX/deliveredge/.dsh/skills/backend-python/SKILL.md` | Thin scoped-rule adapter |
| `/home/certikay/SANDBOX/deliveredge/.dsh/skills/deliveredge-knowledge/SKILL.md` | KB router skill + `references/reading-map.md` |
| `/home/certikay/SANDBOX/deliveredge/.dsh/tools/check_skills.py` | Production version of the validator |
| `/home/certikay/SANDBOX/deliveredge/.dsh/tools/kb.py` | Production version of the KB reader |
| `/home/certikay/SANDBOX/deliveredge/.github/pull_request_template.md` | Verification checklist and contract prompts |
| `/home/certikay/SANDBOX/deliveredge/.githooks/pre-commit` + `.pre-commit-config.yaml` | Working-tree secret scan before commit |
| `/home/certikay/SANDBOX/deliveredge/.github/workflows/secrets.yml` | Working tree + history scan + self-test |
| `/home/certikay/SANDBOX/deliveredge/.github/workflows/ci.yml` | Test/lint/typecheck CI shape |

**Copy the shape, not the content.** DeliverEdge's 79-section KB was grown from
incidents over months; a new project starts at 8–15 sections.

---

## Appendix D — Kickoff prompt

Paste this into the agent in the target repository (with this file present):

```text
Read AGENT-ONBOARDING-PLAYBOOK.md and execute it against this repository.

1. Do Phase 0 only: inspect the repo and fill the inventory table in §2.2.
2. Ask me the §2.3 decision questions in one form, with your recommended
   defaults. Wait for my answers.
3. Build the files in the §3 order using the template in each phase. Replace
   every placeholder.
4. Run the §4 validation, including every negative probe.
5. Report with the §6 template.

Constraints:
- Verify every command, path, test, and tool name you write; do not infer.
- Do not copy DeliverEdge domain rules, text, or section numbers.
- Do not put secrets, env values, or operational data in agent files.
- Do not overwrite existing agent files without showing me a diff first.
- Do not claim a check passed unless you ran it and saw the result.
```
