# Agent-Native CRM

> A full-stack CRM — Kanban pipeline, directory, deterministic entity resolution — where an AI agent is a first-class client that reads and writes through the same safety-checked API as the UI.

![CI](https://github.com/JC-Stacker/agent-native-crm/actions/workflows/ci.yml/badge.svg)
![next](https://img.shields.io/badge/Next.js-15-black)
![typescript](https://img.shields.io/badge/TypeScript-5-blue)
![license](https://img.shields.io/badge/license-MIT-green)

## Overview

Agent-Native CRM is a classic CRM surface — a drag-and-drop pipeline board and a company/contact directory — built so the same operations are reachable two ways: a person dragging a card, or a headless AI agent calling an API route. Both paths run through one **deterministic entity resolver** and one set of write rules, so the agent can never do anything the UI's safety model wouldn't allow.

Everything in this repository is self-contained and runs on **synthetic data** with zero configuration — no database or credentials needed to start. The relational schema, Row-Level Security, and agent API design are production-shaped.

## Highlights

- **Full-stack app** — Next.js App Router, server components for data fetching, client components for the drag-and-drop Kanban board and deal modal, styled with Tailwind CSS.
- **Deterministic entity resolution** — a three-tier resolver (exact → punctuation-normalized → trigram fuzzy) that **never auto-selects a fuzzy match**. Fully unit-tested, and backed in production by PostgreSQL `pg_trgm` similarity functions.
- **Agent-native, safety-gated API** — the endpoints a headless agent calls to resolve, note, and move deals. They **refuse to write (HTTP 409) on an ambiguous or fuzzy match**, requiring human confirmation rather than guessing.
- **Relational data modeling + RLS** — companies, people, and deals (tied to companies so multiple contacts consolidate onto one card), deny-by-default Row-Level Security, trigger-maintained stage history that can't be fabricated by a direct insert, and a service-role-only audit log.

## Architecture

```mermaid
flowchart LR
    subgraph Clients
      UI[Next.js UI<br/>Kanban · Directory]
      AG[Headless AI agent]
    end
    UI -->|drag card / add note| API[Agent API routes<br/>/api/agent/*]
    AG -->|tool call| API
    API --> ER[Deterministic entity resolution<br/>exact → punctuation → fuzzy]
    ER -->|found| DB[(Data layer<br/>in-memory / PostgreSQL + RLS)]
    ER -->|ambiguous / fuzzy| REFUSE[["HTTP 409 — refuse, confirm first"]]
    DB --> LOG[(Append-only audit + stage log)]
```

## Tech stack

Next.js 15 (App Router) · React 18 · TypeScript · Tailwind CSS · dnd-kit · PostgreSQL / Supabase (production) · Vitest

## Getting started

### Prerequisites
- Node.js 18 or newer

### Installation
```bash
npm install
```

### Run it (no database needed)
```bash
npm run dev        # http://localhost:3000 — runs on the in-memory store
```

### Try the agent API directly
```bash
# an exact match resolves
curl -XPOST localhost:3000/api/agent/resolve-entity \
  -H 'content-type: application/json' -d '{"name":"Vertex"}'

# a fuzzy name is REFUSED (409) — the agent must confirm first
curl -i -XPOST localhost:3000/api/agent/add-note \
  -H 'content-type: application/json' -d '{"person_name":"Mike Torres","content":"..."}'

# an exact contact writes
curl -XPOST localhost:3000/api/agent/add-note \
  -H 'content-type: application/json' \
  -d '{"person_name":"Jordan Lee","content":"Left a voicemail about the pilot."}'
```

### Test and build
```bash
npm test           # entity-resolution unit tests
npm run typecheck  # TypeScript, no emit
npm run build      # production build
```

## Using a real database

The app runs on `src/lib/data.ts` (in-memory) out of the box. To back it with PostgreSQL / Supabase, run `db/schema.sql` then `db/seed.sql`, add the keys from `.env.example`, and replace the read/write functions in `src/lib/data.ts` with database queries — the UI and API routes are unchanged.

## Project structure

```
src/
  app/
    board/            Kanban pipeline page (server component)
    directory/        company + contact directory
    api/agent/        agent-callable routes: resolve-entity, add-note, move-deal
  components/         KanbanBoard (dnd-kit), DealModal, Nav
  lib/
    entity-resolution.ts   the three-tier resolver (unit-tested)
    data.ts                in-memory data layer (swap for a database)
    types.ts               domain model
db/
  schema.sql          production schema: tables, RLS, triggers, fuzzy functions
  seed.sql            synthetic seed data
tests/                entity-resolution unit tests
docs/                 architecture diagram
```

## License

MIT — see [`LICENSE`](LICENSE).

## Author

Joseph Celaya
