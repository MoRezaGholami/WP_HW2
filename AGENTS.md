# Agent instructions — Leitner Box

## How to run

```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm build
```

Use pnpm. Do not introduce npm/yarn lockfiles.

## Role split (anti vibe-coding)

| Artifact | Owner | Agent may |
|----------|--------|-----------|
| `PRD.md`, `AGENTS.md` | Student | Critique or ask clarifying questions only |
| Domain types | Student writes first | Critique only |
| Leitner transition table | Student | Implement pure function that matches the table exactly |
| Study session state sketch | Student | Review impossible states, then help implement |
| Manual test checklist | Student runs | Help debug from observed failures |
| Feature code | Collaborative | Implement against PRD; student reads, tests, owns quality |

Do not dump large unreviewed feature sets in one shot without matching the current phase.
Do not invent requirements that are not in `PRD.md` or the assignment.

## Hard bans

- No `any` without a written justification in the report
- No `@ts-ignore` / `@ts-expect-error` to hide type errors
- No unnecessary `as` casts; prefer narrowing and validators
- No backend, server routes, or remote DB
- No replacing the Leitner table or intervals to “make tests pass”
- No storing filtered/search views as the canonical card list
- No accepting invalid JSON import or cloze text by “fixing”
- No animation that blocks answer reveal or session progress
- No commit messages like `update`, `final`, `fix stuff`
- No new dependency unless needed; document every added library in the report

## Project layout expectations

```text
src/
  types/      # data model only
  domain/     # pure Leitner, cloze, filter, due helpers — no React
  storage/    # LocalStorage read/write + validation
  state/      # app state near shared parent / context
  pages/      # route pages
  components/ # UI pieces
  styles/     # CSS variables and global styles
```

## Recurring agent mistakes to avoid

1. **Broken LocalStorage parse** — Always validate shape after `JSON.parse`; never assume fields exist. Corrupt data → safe default, no throw to UI.
2. **Leitner coupled to components** — Box moves and `nextReviewAt` belong in `domain/`, not inside button handlers mixed with JSX.
3. **Leaking timers** — Timed mode must clear intervals/timeouts in `useEffect` cleanup; guard against double submit on timeout + click.
4. **Losing progress on reload** — Persist in-progress session (deck id, queue order, index, answers, stats) and resume the same card.
5. **Filter mutates source of truth** — Derive filtered lists; never write filter output back over decks/cards state.
6. **Cloze edit resets progress** — Match blanks by stable identity/order rules; preserve box and schedule for unchanged blanks.
7. **Skipping empty/error states** — Every list and session entry needs empty and error UI.
8. **Over-installing libraries** — Prefer browser forms + local state; add React Hook Form / motion libs only with a reason in the report.

## Implementation order

Follow homework sections in order. Each phase builds on the previous.
Do not start study UI before types, storage, and Leitner domain exist.
Do not start cloze before core study flow works.

## Before coding storage

List failure points for reading persisted data (missing key, invalid JSON, wrong types, card without box, orphan cards, duplicate ids). Then implement validators and test with Console-injected bad payloads.

## Quality bar before calling a feature done

- Matches PRD done criteria for that feature
- `pnpm typecheck` clean
- Student-verified manual check for that feature
- One focused commit with a clear message
