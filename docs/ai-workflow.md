<!--
  What is this file?
  A one-page map of how we build Waypoint together with Claude, for the owner to learn from.
  Read this first; it explains what the other new files are for.
-->

# How we build Waypoint with Claude (one-page map)

Think of Claude as a new colleague who forgets everything after each chat.
These files are the notes we leave on the desk so the next chat starts already knowing the rules.

```
                       +---------------------------+
   You ask for a  ---> |  Claude reads CLAUDE.md   |  "the team rules"
   feature             +-------------+-------------+
                                     |
              big feature?  yes      v                 UI change?  yes
         +-----------------  docs/specs/  ----+   +--> docs/design.md
         |                 "the recipe card"  |   |   "the style guide"
         v                                    v   |
   you agree the spec  ------------------->  Claude builds + tests
                                              |
                                              v
                                     Pull request  --->  you review and merge
```

| File | Plain words | Who reads it |
| --- | --- | --- |
| [`CLAUDE.md`](../CLAUDE.md) | Team rules: commands, code layout, things never to break | Claude, every session |
| [`docs/design.md`](design.md) | How the app looks: colours, spacing, words, the Today layout | Claude, for any screen change |
| [`docs/specs/`](specs/README.md) | One-page plan for a feature, agreed before coding | You and Claude |
| [`.claude/commands/new-module.md`](../.claude/commands/new-module.md) | A saved checklist; type `/new-module` to run it | Claude, when you type the command |
| [`docs/adr/`](adr/README.md) | Why we made big technical choices | Interviewers, future you |

One lesson at a time is fine: start with `CLAUDE.md`, the rest can wait.
