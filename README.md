# Agent-Native CRM

A full-stack CRM — Kanban pipeline, directory, deterministic entity resolution —
where a headless AI agent is a **first-class client** that reads and writes
through the same safety-checked API the UI uses.

![CI](https://github.com/JC-Stacker/agent-native-crm/actions/workflows/ci.yml/badge.svg)
![next](https://img.shields.io/badge/Next.js-15-black)
![license](https://img.shields.io/badge/license-MIT-green)

> **Public edition.** Sanitized from a system running in production. All data is
> fictional B2B-SaaS sales data, there are no credentials or real customers, and
> the app runs with **zero configuration** on an in-memory store. The relational
> schema, RLS, and agent API design are real.

---

## What it is

The classic CRM surface — a drag-and-drop Kanban pipeline and a company/contact
directory — built so that the same operations are reachable two ways: a person
dragging a card, or a headless agent calling an API route. Both paths go through
one **deterministic entity resolver** and one set of write rules, so the agent
can't do anything the UI's safety model wouldn't allow. The standout rule: a
write is **refused (HTTP 409) on an ambiguous or fuzzy name match** — the agent
must confirm with a human first, never guess.

```mermaid
flowchart LR
    subgraph Clients
      UI[Next.js UI<br/>Kanban · Directory]
      AG[Headless agent<br/>e.g. the Agent OS platform]
    end
    UI -->|drag card| API[Agent API routes<br/>/api/agent/*]
    AG -->|tool call| API
    API --> ER[Deterministic entity resolution<br/>exact → punctuation → fuzzy]
    ER -->|found| DB[(Data layer<br/>in-memory / Postgres)]
    ER -->|ambiguous / fuzzy| REFUSE[["HTTP 409 — refuse, don't guess"]]
    DB --> LOG[(Append-only audit + stage log)]
```

## What it demonstrates

**Full-stack build** — Next.js App Router, server components for data-fetching,
client components for the dnd-kit Kanban board and modal, Tailwind styling.

**Relational data modeling + RLS** (`db/schema.sql`) — companies, people, deals
tied to companies (so multiple contacts consolidate onto one card), a join table
for deal contacts, deny-by-default Row Level Security, trigger-maintained stage
history that can't be fabricated by a direct insert, and a service-role-only
audit log.

**Deterministic entity resolution** (`src/lib/entity-resolution.ts`) — the piece
of real algorithmic work: a three-tier resolver (exact substring →
punctuation-normalized → trigram fuzzy) that **never auto-selects a fuzzy
match**. Fully unit-tested (`tests/`), and backed in production by `pg_trgm`
`word_similarity` RPCs (`db/schema.sql`).

**Agent-native API design** (`src/app/api/agent/*`) — the endpoints a headless
agent calls to resolve, note, and move deals — sharing the UI's resolver and
refusing to write on an unconfirmed match. This is the CRM half of a larger
system: the companion [Agent OS](https://github.com/JC-Stacker/agent-os-platform) platform
drives these routes.

## Quickstart

```bash
npm install
npm run dev        # http://localhost:3000 — runs on the in-memory store, no DB needed
npm test           # entity-resolution unit tests
npm run build      # production build
```

Try the agent API directly:

```bash
# exact match resolves
curl -XPOST localhost:3000/api/agent/resolve-entity -H 'content-type: application/json' -d '{"name":"Vertex"}'

# a fuzzy name is REFUSED (409) — the agent must confirm first
curl -i -XPOST localhost:3000/api/agent/add-note -H 'content-type: application/json' \
  -d '{"person_name":"Mike Torres","content":"..."}'

# an exact contact writes
curl -XPOST localhost:3000/api/agent/add-note -H 'content-type: application/json' \
  -d '{"person_name":"Jordan Lee","content":"Left a voicemail about the pilot."}'
```

## Using a real database

The app runs on `src/lib/data.ts` (in-memory) out of the box. To back it with
Postgres/Supabase, run `db/schema.sql` then `db/seed.sql`, add the keys from
`.env.example`, and replace the read/write functions in `src/lib/data.ts` with
Supabase queries — the UI and API routes are unchanged.

## Project layout

```
src/
  app/
    board/            Kanban pipeline page (server component)
    directory/        company + contact directory
    api/agent/        agent-callable routes: resolve-entity, add-note, move-deal
  components/         KanbanBoard (dnd-kit), DealModal, Nav
  lib/
    entity-resolution.ts   the 3-tier resolver (unit-tested)
    data.ts                in-memory data layer (swap for Supabase)
    types.ts               domain model
db/
  schema.sql          production schema: tables, RLS, triggers, fuzzy RPCs
  seed.sql            fictional seed
tests/                entity-resolution unit tests
```

## License

MIT — see `LICENSE`.
