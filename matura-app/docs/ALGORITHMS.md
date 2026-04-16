# Algorithms — Elo Rating, Task Selection, Progress Tracking

## Elo Rating System

**Source:** `src/lib/ratings.ts`

Standard Elo formula adapted for task difficulty matching.

### Parameters

- **K-factor:** 40 (high volatility — small number of attempts means each one matters)
- **Start rating:** 1500 (matches difficulty formula center point)
- **Scale factor:** 400 (standard Elo denominator)

### Formula

```
expectedScore = 1 / (1 + 10^((taskDifficulty - studentRating) / 400))
actualScore = points_awarded / points_max
newRating = oldRating + K * (actualScore - expectedScore)
```

### Per-tag tracking

Elo is computed **per sub_tag**, not globally. Each of the 25 sub_tags has an independent rating.
This enables identifying weak topics for targeted practice.

### Chronological processing

Attempts are sorted by timestamp before Elo computation, not by storage order. This ensures
consistent ratings regardless of when attempts are synced or reloaded.

### History

Every attempt appends an entry to a `history` array: `{ timestamp, rating }`. History is never
pruned — it grows indefinitely with attempts. Used for future progress charts.

### Average rating

Simpler alternative metric: `sum(points_awarded) / sum(points_max) * 100`. Used alongside Elo
in progress views.

---

## Task Selection Algorithm

**Source:** `src/lib/task-selection.ts`

### Single next task (`selectNextTask`)

Strategy: find weakest topic, then best-difficulty unattempted task in that topic.

1. **Find weakest sub_tags:** Sort all 25 sub_tags by Elo (ascending). Take bottom 5
   (`WEAK_TAG_COUNT`). Tiebreaker: least recently practiced.
2. **Within weakest tag, prefer unattempted:** Filter tasks in chosen sub_tag to unattempted
   only. Pick the one closest to student's current Elo for that sub_tag (difficulty matching).
3. **All attempted? Retry worst:** If every task in the sub_tag has been attempted, sort by
   best score and pick the worst-scored task for retry.
4. **Fallback chain:**
   - No unattempted in weakest 5 sub_tags → any unattempted task (any sub_tag)
   - Everything attempted → worst overall score across all tasks

### Multiple suggestions (`selectNextTasks`)

Returns up to 4 (`SUGGESTION_COUNT`) diverse tasks, one per different sub_tag. Same logic as
single selection but ensures tag diversity across suggestions.

### Cold start

When no attempts exist, all sub_tags are at `ELO_START_RATING = 1500`. First 5 are picked
arbitrarily. Tasks closest to difficulty 1500 are selected — these are medium-difficulty tasks,
a reasonable starting point.

---

## Progress Tracking

**Source:** `src/components/progress/progress-summary.tsx`, `progress-tracker.tsx`

### Progress summary (home page)

- Reads ALL attempts, finds latest attempt per task, extracts score
- "Worst topics" = sub_tags with lowest average percent score among attempted
- Shows max 5 worst topics, rest hidden under collapsible
- Returns `null` (hidden) if no attempts exist

### Progress tracker (grid view)

Two views:

- **Exam view:** Groups tasks by source year and level. Interactive grid of score badges.
  Task numbers sorted by `parseFloat()` for numeric order.
- **Topic view:** Groups by mega_tag → sub_tag. Shows Elo and average percent per topic.
  Weakest sub_tag (lowest Elo) is highlighted.

### Score badge colors

| Score range | Color |
|-------------|-------|
| < 40% | Rose/red |
| 40-60% | Orange |
| 60-80% | Yellow |
| 80%+ | Emerald/green |
| No attempt | Gray |

---

## State Management

### Attempt persistence

- **Storage:** `localStorage` key `matura:grading-attempts:v1`
- **Sync:** Custom event `matura:grading-attempts-updated` dispatched after every write.
  Both native `StorageEvent` and custom event listeners are used for cross-tab sync.
- **Server snapshot:** Always returns empty array (prevents hydration mismatch with
  `useSyncExternalStore`)
- **No expiration:** Attempts grow indefinitely until user clears localStorage
- **ID generation:** `crypto.randomUUID()` with fallback to `${taskId}-${Date.now()}` for
  browsers without crypto support

### Other localStorage keys

- `matura:target-level` — level filter for next-task button ("PP", "PR", or missing = all)
- `matura:confetti-enabled` — confetti toggle ("false" string = off, missing = on)

---

## Performance Notes

- Grid views render ALL cells (no virtualization). 541 tasks could be slow in TopicView.
- Only task browser has pagination (24 per page).
- Elo/average ratings are recomputed on every render — no memoization.
- Image previews use `URL.createObjectURL()`, manually revoked on cleanup.
