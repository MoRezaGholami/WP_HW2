# Product Requirements Document — Leitner Box

## What the app does

A client-side Leitner Box flashcard app built with React and TypeScript.
Users manage decks and cards, study due cards with spaced repetition across five boxes,
and keep all data in LocalStorage. There is no backend.

## Pages and navigation

| Page | Purpose |
|------|---------|
| Decks | List, create, rename, delete decks; show total and due card counts |
| Deck detail / cards | CRUD flashcards inside a deck |
| Study session | Review due cards for one deck (normal or timed) |
| Session result | Summary after a finished session |
| All cards | Search and filter across cards |
| Settings | Test mode (intervals in minutes) and related preferences |

Navigation between these pages must work via the router.

## Features and done criteria

### Decks and flashcards
**Done when:**
- Create / view / edit / delete decks
- Deck name cannot be empty or duplicate
- Deleting a deck asks for confirmation and removes its cards and any in-progress session for that deck
- Create / view / edit / delete cards; question and answer cannot be empty
- Deck list shows total cards and due cards
- New cards start in box 1 and are immediately reviewable

### LocalStorage persistence
**Done when:**
- Decks, cards, review state, in-progress session, and settings persist across reload
- Empty or invalid stored data does not crash the app; app recovers to a safe empty/default state

### Leitner logic (domain, not UI)
**Done when:**
- Correct → move to next box (box 5 stays at 5)
- Incorrect → reset to box 1
- Intervals for boxes 1–5: 1, 2, 4, 8, 16 (days, or minutes in test mode)
- `nextReviewAt` is recalculated from the new box
- Settings expose a test mode that uses minutes instead of days

### Study session
**Done when:**
- Session starts only with due cards (due time ≤ now), oldest first
- Flow: show question → reveal answer → «بلد بودم» / «بلد نبودم»
- Progress shows total, correct, incorrect; each answer is saved before the next card
- Early exit is allowed; unanswered cards keep their box/schedule
- At most one in-progress session at a time
- Reload mid-session resumes from the same card with recorded answers
- If no due cards: session does not start; show nearest next review time
- Result screen: correct/incorrect counts, success %, duration, cards whose box changed; in timed mode also timed-out count

### Timed mode
**Done when:**
- 15 seconds from question display until answer is recorded
- Visual warning in the last 5 seconds
- Timeout counts as incorrect and advances
- Timer remains correct across browser tab visibility changes
- Duplicate answer submission is prevented
- After reload, the current card timer restarts from the beginning
- Timers are cleaned up in `useEffect` cleanup

### Search, filter, import/export
**Done when:**
- All-cards page searches question or answer (English case-insensitive)
- Filter by due / not due / all; search and filter combine
- Filter results are never written back as the source-of-truth list
- Export decks+cards to JSON; import validates and rejects invalid files without mutating current data

### UI
**Done when:**
- Responsive layout with empty, error, and loading states
- Limited CSS variable palette and fixed spacing/type scale
- Study page focuses on the card
- Simple CSS transitions; optional motion only for a clear purpose (e.g. card flip) without blocking reveal
- Respect `prefers-reduced-motion`

### Cloze (fill-in-the-blank) cards
**Done when:**
- User can enter text with `]]answer[[` markers; each blank becomes its own card
- Blank is hidden until answer reveal
- Each cloze card has its own box and schedule
- Editing the source text adds only new blanks and removes deleted blanks without resetting remaining cards’ box/schedule
- Invalid text (unclosed blank or no blanks) is rejected

### Bonus: Undo / Redo
**Done when:**
- In normal (non-timed) sessions, undo last answer and redo it
- Undo restores card state and session stats
- New answer after undo clears redo history
- Disabled in timed mode; history cleared on reload or session end

### Bonus: Written quiz
**Done when:**
- User types the answer; then sees result and correct answer
- Comparison ignores leading/trailing whitespace
- Independent practice session; does not change box or schedule
- End summary lists correct/incorrect and each mistake (question, user answer, correct answer)

## Out of scope

- Backend, auth, multi-user sync, or cloud storage
- Native mobile apps
- Audio/image card content
- Third-party Leitner algorithm variants beyond the assignment table
- Arbitrary animation libraries unless justified in the report
- Vibe-coding / unreviewed agent dumps without student verification

## Technical constraints

- React + TypeScript, client-only
- Suggested toolchain: Vite, pnpm, React Router
- Keep form/session state local to the component or nearest shared parent first
- No unjustified `any`, unnecessary `as`, or `@ts-ignore`
- Leitner and cloze logic live outside React components
- Commits show the build path; each commit is one clear task
