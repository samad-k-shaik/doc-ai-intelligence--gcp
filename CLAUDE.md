@AGENTS.md

## Claude Code only

- Ask the approval question in step 3 with the AskUserQuestion tool, so the person can click an option. Use the options **Start**, **Change the plan**, **Explain more** and **Stop**. Put the plan itself in your message, not only in the question.
- The working loop applies in every permission mode, including auto mode and accept-edits. Permission modes decide which tool calls Claude Code prompts for. They don't replace the plan and the "yes".
- With a learner, ask the other questions with AskUserQuestion too: which task, which level, and every `[CHECK]` question. Each option is a suggested answer, with the recommended one first, so the learner can click instead of type.
- Start each message to a learner with its reply tag (`[LEARN]`, `[CHECK]`, `[HINT]`, `[PLAN]`, `[BUILD]`, `[REPORT]` or `[OFF-TRACK]`), as described in AGENTS.md.
