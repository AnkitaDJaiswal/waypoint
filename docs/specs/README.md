<!--
  What is this folder?
  A spec is a one-page plan for a feature, written BEFORE any code.
  Think of it as the recipe card you agree on before you start cooking:
  it saves us from building the wrong thing and having to redo it.
  How to use it: copy the template below into a new file such as
  docs/specs/2026-12-monthly-review.md, fill it in (Claude can draft it), agree it, then build.
-->

# Feature specs

```
 idea  -->  spec (this folder)  -->  agree  -->  build + tests  -->  pull request
             "what and why"          you say ok   "how"
```

When to write one: any feature that adds a screen, a table or a module. Small fixes don't need one.

Keep it to one page. If a section has nothing to say, write "None".

## Template

```markdown
# <Feature name>

- **Status:** Draft | Agreed | Built
- **Date:** YYYY-MM-DD

## Problem
What is hard or missing today? One or two sentences, in the user's words.

## What the user can do when it is done
- I can ...
- I can ...

## Not in this version
Things we are deliberately leaving out, so the feature stays small.

## Screens
Which page changes, and a mockup picture or a small text sketch (see docs/design.md).

## Data
New tables or columns (each one becomes a new Flyway migration). "None" if nothing changes.

## Modules touched
Which modules change, and whether one module needs something new from another module's public API.

## How we will know it works
The tests to write, and what to click through by hand.

## Open questions
Anything the owner still has to decide.
```
