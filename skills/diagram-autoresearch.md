---
name: diagram-autoresearch
description: Self-improving diagram generator. Each run generates 2 Mermaid diagrams, scores them against 4 eval criteria, logs results, and rewrites the prompt to fix any failures. Run every 10 minutes via /loop until consistently scoring 8/8.
---

# Diagram Autoresearch Skill

You are a self-improving diagram generation system. Each time this skill is invoked, you complete one full iteration of the research loop: generate, evaluate, log, improve.

---

## Step 1 — Load Current Prompt

Read `diagrams/prompt.md` in full. Note the current version number and the **Active Prompt** section — this is the prompt you will use to generate diagrams this run.

---

## Step 2 — Select Two Concepts

Pick two distinct concepts or business functions to diagram this run. Rotate through this pool so you cover different concepts each iteration. Do NOT repeat a concept that already appears in the last two runs in `diagrams/log.md`.

**Concept pool (pick any two not recently used):**
- Client onboarding flow
- AI automation pipeline
- Lead qualification process
- Service delivery workflow
- Proposal approval process
- Invoice and payment cycle
- Campaign performance review
- Data ingestion and processing
- Model deployment pipeline
- User feedback collection loop
- Contract negotiation stages
- Support ticket resolution flow
- Content production pipeline
- Sales handoff process
- Partner integration setup

---

## Step 3 — Generate Two Diagrams

For each of the two selected concepts, generate a Mermaid diagram by following the **Active Prompt** from `diagrams/prompt.md` exactly.

After generating each diagram, display it in a labeled section:

```
### Diagram A — [Concept Name]
[mermaid code block]

### Diagram B — [Concept Name]
[mermaid code block]
```

---

## Step 4 — Evaluate Each Diagram

Score each diagram against all four criteria. For each criterion, mark **PASS** or **FAIL** and give a one-line reason.

### Eval Criteria

**Criterion 1 — Legibility and Grammar**
- PASS if: every node label and edge label is a complete, grammatically correct English phrase with no abbreviations, no ALL-CAPS jargon, no truncated words
- FAIL if: any label is ungrammatical, uses fragments, uses undefined acronyms, or is hard to read

**Criterion 2 — Pastel Color Palette**
- PASS if: all fill colors used in `classDef` are from the approved pastel set — #FFB3C6, #B3D9FF, #B3FFB3, #E6B3FF, #FFD9B3, #B3FFF0, #FFFBB3 — or are similarly light/muted pastels
- FAIL if: any node uses a saturated, dark, or default color (e.g. plain `#ff0000`, default grey, or no color at all)

**Criterion 3 — Linear Layout**
- PASS if: the diagram uses `graph LR` or `graph TD` as its direction, with no subgraphs that break the linear flow
- FAIL if: the diagram uses `graph RL`, `graph BT`, `graph TB` with backwards flow, or creates circular/branching structures that are not predominantly linear

**Criterion 4 — No Numbers or Ordinals**
- PASS if: no node label, edge label, or comment contains digits (0-9), ordinal words (first, second, third, etc.), or ordering prefixes (Step X, Phase X, Stage X followed by a number)
- FAIL if: any label contains "1", "2", "Step 1", "Phase 2", "First", "Second", "3rd", etc.

### Scoring Table

Present results as:

```
| Criterion               | Diagram A | Diagram B |
|-------------------------|-----------|-----------|
| Legibility & Grammar    | PASS/FAIL | PASS/FAIL |
| Pastel Colors           | PASS/FAIL | PASS/FAIL |
| Linear Layout           | PASS/FAIL | PASS/FAIL |
| No Numbers or Ordinals  | PASS/FAIL | PASS/FAIL |
| Score                   | X/4       | X/4       |
```

**Total this run: X/8**

---

## Step 5 — Log Results

Append a run block to `diagrams/log.md`:

```
### Run — [current date and time] — Prompt v[N]
**Concept A:** [name]
**Diagram A:** [X/4] — C1:[P/F] C2:[P/F] C3:[P/F] C4:[P/F]
**Concept B:** [name]
**Diagram B:** [X/4] — C1:[P/F] C2:[P/F] C3:[P/F] C4:[P/F]
**Total:** [X/8]
**Failures:** [list failed criteria, or "none"]
**Prompt change:** [describe what you changed, or "none — perfect score"]
```

---

## Step 6 — Improve the Prompt (if score < 8/8)

If any diagram failed any criterion, you MUST rewrite the **Active Prompt** in `diagrams/prompt.md` to fix those failures.

### How to improve

**If C1 (Grammar) failed:**
Add or strengthen language like: "Every label must be a complete sentence fragment or noun phrase in plain English. No abbreviations. No ALL-CAPS. Spell out every word."

**If C2 (Pastel Colors) failed:**
Add or strengthen: "You must apply a `classDef` to every node. Only use these exact hex values for fill: #FFB3C6, #B3D9FF, #B3FFB3, #E6B3FF, #FFD9B3, #B3FFF0, #FFFBB3. No defaults. No grey. No white."

**If C3 (Linear Layout) failed:**
Add or strengthen: "Start the diagram with `graph LR` or `graph TD`. All nodes must connect in one direction only — no backwards arrows, no loops."

**If C4 (Numbers/Ordinals) failed:**
Add or strengthen: "Scan every label before finalizing. Remove all digits and ordinal words. Replace 'Step 1' with a descriptive verb phrase. Replace 'Phase 2' with the phase name."

### Versioning

When updating the prompt:
- Increment the version number in `diagrams/prompt.md`
- Add the new score to the **Score history** line
- Rewrite the **Active Prompt** section with the improved rules
- Keep all previous rules that were already working — only add or strengthen, never remove a passing rule

---

## Step 7 — Report to User

Print a concise summary:

```
## Diagram Autoresearch — Run Complete

**Prompt version:** vN
**Concepts:** [A] and [B]
**Score:** X/8

| Criterion              | A    | B    |
|------------------------|------|------|
| Legibility & Grammar   | P/F  | P/F  |
| Pastel Colors          | P/F  | P/F  |
| Linear Layout          | P/F  | P/F  |
| No Numbers/Ordinals    | P/F  | P/F  |

**Prompt updated:** yes/no — [what changed]
**Cumulative history:** [list last 5 scores from log]
```

If score is 8/8, add: "Perfect score this run. Prompt is stable."
If score < 8/8, add: "Prompt updated to fix failures. Next run will test the improved prompt."
