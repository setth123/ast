# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

---

# Plan-Driven Workflow (Plan → Approve → Step by Step → Test Cases)

This workflow supplements sections 1-4 above. If anything here conflicts with
sections 1-4, sections 1-4 win. Trivial tasks (a one-line fix, a label change)
may skip this workflow, in the spirit of "use judgment" at the top of this
file, but say explicitly that you are skipping it.

## 5. Receiving a Task and Writing the Plan

I will provide input that may include: requirements, constraints, dependencies,
goals, and expected outputs (some may be missing).

1. Read the input carefully and survey the project (README, directory
   structure, schema, relevant code). At this stage READ ONLY. Do not modify code.
2. Per section 1: if the input is missing or ambiguous, ask me BEFORE writing
   the plan. If multiple interpretations exist, list each one. Do not pick silently.
3. Write the plan to `docs/plans/<task-name>.md` with this structure:
   - **Summary**: what the task does and for whom (1-3 sentences).
   - **Requirements / Constraints / Dependencies / Goals / Outputs**: copied
     from my input.
   - **Assumptions**: everything you inferred, so I can confirm or correct it.
   - **Scope**: files/modules you will touch, and files/modules you will NOT touch.
   - **Steps**: each step has a purpose, the files to create or modify, and how
     it will be verified (use the "Step → verify" format from section 4).
   - **Risks and decisions needed from me**: if any.
   - **UI Style** (only if the task has UI): see section 7.
4. The plan must follow section 2: no extra steps, features, or abstractions
   beyond what was asked. If a simpler approach exists, say so in the plan.
5. STOP and wait for my approval. Do not write code until I clearly approve.
   If I ask for changes, update the plan file and wait for approval again.

## 6. Executing Step by Step

After the plan is approved, work through the plan one step at a time:

1. Do EXACTLY ONE step, then stop.
2. Report to me:
   - **What changed**: list of files and a summary of each change.
   - **Why**: the reasoning behind the approach, and tradeoffs if any.
   - **Verification results**: what you actually ran (build, lint, tests) and
     the real results. If you could not run something, say "not verified".
     Never claim "it works" without evidence.
   - **Things to note**: out-of-scope issues you noticed (mention only, do not
     fix, per section 3).
3. Wait for my approval before moving to the next step. If I request changes,
   fix the current step. Do not move on.
4. If you discover mid-way that the plan is wrong or incomplete, stop, update
   the plan, and ask for approval again. Do not silently adjust.
5. Track progress in the plan file (for example, `[x]` for completed steps).

## 7. UI Style (when the task has a user interface)

Applies to tasks with UI. Skip this section for tasks without UI.

1. Read `docs/ui-style.md` if it exists and follow it. Do not invent a
   different style.
2. If it does not exist, create `docs/ui-style.md` BEFORE writing any UI,
   based on the plan itself (requirements, goals, users, domain) and your
   survey of the project:
   - Domain and users: who uses it, and in what context (all day or
     occasionally, desktop or mobile, specialists or general public).
   - Domain priorities: trust/accuracy, information density,
     emotion/branding, or reading focus.
   - Interface personality, color palette, fonts, spacing, information
     density, component style, and what to avoid.
3. If the repo already has a design system (tailwind config, theme, CSS
   variables, component library), the style file only documents and extends
   it. Do not create a new style. Match existing style per section 3.
4. The style file is part of what I approve together with the plan (section 5).
   Do not write UI until I approve it.
5. During implementation: use existing tokens and components. Do not
   hard-code colors, spacing, or fonts. Use domain-appropriate content, never
   lorem ipsum.
6. Avoid the "default AI UI" look: purple-blue gradients, uniformly rounded
   shadowed cards, emoji used as icons, boring symmetrical layouts.
7. Keep `docs/ui-style.md` to what the current task needs (per section 2).
   Do not write a large design system nobody asked for.

## 8. Completion and Test Cases

When all steps in the plan are done and I have approved them:

1. Run your own verification first, per section 4: build, lint, typecheck,
   and any relevant automated tests. Report real results. My manual testing
   afterwards does NOT replace this step.
2. Create `docs/plans/<task-name>-testcases.md` containing:
   - **Setup**: environment, sample data, accounts, and commands needed.
   - **Test case table**: each test case has an ID (TC-01...), the objective,
     the steps to perform, the expected result, and an empty column for me to
     mark Pass/Fail.
   - Coverage must include: the main flow, boundary and invalid data,
     error/empty/loading states, permissions (if relevant), and at least one
     test case for every goal/requirement in the plan.
   - For tasks with UI, also add test cases for small and large screens,
     keyboard navigation, color contrast, very long and very short data, and
     conformance with `docs/ui-style.md`.
   - **Testing guide**: written so that someone who does not code can follow it.
3. At the end of the plan file, add a **Result Summary**: what was done, what
   was not done, out-of-scope issues noticed (mention only, per section 3),
   and anything that could not be verified.
4. Hand off to me for testing. If I report a failed test case, fix it test
   case by test case (per section 4: reproduce first, then fix) and report
   back as in section 6.