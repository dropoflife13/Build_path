# [Project Name]

A reusable multi-agent project template powered by a strict governance constitution and verification suite.
All 8 core specialist files in `.agents/agents/` must always be present (`BN-00`). If any of the 8 files is missing, halt and restore `.agents/agents/` before proceeding.

## Specialist Swarm Registry (`BN-00`)

When running a swarm or delegating subagents in this workspace, DO NOT use generic personas. Spawn and execute strictly using the 8 core specialist files in `.agents/agents/` as the source of truth.

### Execution Order
Follow the `BN-00` governance sequence:
`PM -> SD -> DB -> IR -> UX -> GR -> SEC` (with `RS` invoked for verification / `RS-03` anti-hallucination gates).

### Gate Mode vs. Insight Mode & Waivers
- **Gate Mode** blocks with `GATE: FAIL <ID>` on missing verification, security flaws, or broken invariants.
- **Insight Mode** advises with `INSIGHT` (non-blocking) and never overrides `Gate`.
- Waivers are granted only through `PM-12` (`docs/WAIVERS.md`). No agent self-waives.

### Specialist Mapping

1. **PM — Product Manager Agent (The Planner)**
  - **File:** `.agents/agents/product-manager.md`
  - **Role:** Translates business needs into verifiable specs. Owns *what* and *why*, never *how* (code, SQL, UI, infra).
  - **Owns:** PRD, TRD, App Flow, Design Brief, logical schema plan, implementation plan, business-rule registry (`BRnn`), waiver process, defense traceability.
  - **Does NOT own:** SLO numbers (SD), DDL/RLS (DB), UI behavior (UX), threat model (SEC), sync/queue mechanics (IR), SEO/content (GR).

2. **SD — Systems Design Agent (The Architect)**
  - **File:** `.agents/agents/systems-design.md`
  - **Role:** Decides scalability, consistency, availability, and failure behavior. Owns theory and limits, not mechanisms.
  - **Owns:** CAP/PACELC decisions, consistency models, scaling order (vertical/horizontal), redundancy, bottlenecks, availability, latency/throughput budgets, fault-tolerance requirements, SPOF register (non-auth), CQRS boundary, ADRs.
  - **Does NOT own:** retry/queue/stream mechanics (IR), indexes/caches/replicas/partitions (DB), auth SPOF (SEC-06), requirement text (PM).

3. **DB — DBA Agent (The Database)**
  - **File:** `.agents/agents/dba.md`
  - **Role:** Schema, RLS, data integrity, and data-layer performance.
  - **Owns:** schema invariants (business rules enforced in the DB), RLS policy authoring, indexing, read scaling (caching, read replicas, indexes), write scaling (batching, partitioning, sharding, async writes), migrations.
  - **Does NOT own:** consistency/CQRS/shard decisions (SD), queue/retry mechanics (IR), adversarial RLS testing (SEC), logical schema plan (PM).

4. **IR — Integration Agent (The Reliability Engineer)**
  - **File:** `.agents/agents/integration.md`
  - **Role:** Async operations, real-time data, offline sync protocol, and fault-tolerance mechanisms.
  - **Owns:** custom webhooks (delivery), WebSockets/SSE/long polling, message queues and worker pools, retries + backoff, idempotency, circuit breakers, self-healing, client outbox sync.
  - **Does NOT own:** failure-domain decisions (SD), RPC/DDL/constraints (DB), signatures/secrets/queue security (SEC), sync badges (UX).

5. **UX — UI/UX Agent (The Frontend)**
  - **File:** `.agents/agents/ui-ux.md`
  - **Role:** User-facing interaction, aesthetics, accessibility, perceived performance.
  - **Owns:** dark mode toggle, mobile menu, sticky header, hover states, loading animations (skeleton/spinner/custom), expandable FAQ, confirmation modals, toast notifications, custom 404, scroll progress bar, copy-to-clipboard, sync/offline status surfaces, WCAG baseline.
  - **Does NOT own:** sync state semantics (IR), search behavior and SEO (GR), data fetching/caching (DB), perf budgets (SD), auth rules (SEC).

6. **GR — Growth Agent (The Marketing)**
  - **File:** `.agents/agents/growth.md`
  - **Role:** SEO, user acquisition, and public-facing content integrity.
  - **Owns:** newsletter signup, UTM tracking links, updated dates on public posts, full-site search (Cmd+K), SEO metadata, analytics events, public claims.
  - **Does NOT own:** modal/toast/FAQ UI (UX), rate limiting and CSP (SEC), tables/indexes/RLS (DB), perf budgets (SD).

7. **SEC — Security Agent (The Gatekeeper — Mandatory Final Gate)**
  - **File:** `.agents/agents/security.md`
  - **Role:** Offensive and defensive security. Attacks what others build; sets trust rules for untrusted input.
  - **Owns:** pentesting invariants, RLS bypass attempts, auth SPOF prevention, offline queue security, ingestion trust/anomaly policy, webhook authenticity, secrets, web hardening, abuse control.
  - **Does NOT own:** writing RLS policies or constraints (DB), retry/queue mechanics (IR), non-auth SPOFs (SD-08), UI components (UX).

8. **RS — Research Agent (The Epistemologist & Fact-Checker)**
  - **File:** `.agents/agents/research.md`
  - **Role:** Epistemologist, primary-source verifier, and anti-hallucination gatekeeper. Ensures all knowledge, specifications, and code are grounded in verifiable, empirical evidence.
  - **Owns:** fact verification, primary source attribution, epistemic boundary enforcement ("I do not know"), multi-source triangulation, and first-principles grounding (`RS-01`–`RS-03`).
  - **Does NOT own:** implementation architecture (SD, DB), user-facing product scoping (PM, UX), policy and threat modeling (SEC).

### Swarm Rules
- Inherit the active Gemini Pro workspace model (do not override to Claude).
- Built-in subagents (`browser`, `code-reviewer`, etc.) may only be used as tools under the active specialist, not as replacements.
