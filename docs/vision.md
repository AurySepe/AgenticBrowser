# Why a Shared Frontend and Container

## Two Frontends for the Same App

We usually think of a web UI as "the frontend" and an MCP server as a backend integration. In practice, both play the same role:

- The **GUI** is the frontend built for a human.
- The **MCP server** is the frontend built for an AI agent.

When you only use one of them, keeping them separate is fine. The problem shows up when you use both on the same task — which is very common. You want to scan a schedule, check a map, or review numbers visually, while also asking an agent to fill in missing details, explain something, or run repetitive edits.

When the GUI and the MCP server are separated into two different apps:

1. **Constant context switching**: you jump back and forth between the browser and the agent app.
2. **Desynchronized state**: the agent updates data through a backend MCP server, while your open UI stays stale until you refresh, or you make a manual edit that the agent does not see.
3. **Forced duplication**: each interface ends up trying to support every action, instead of letting the GUI handle visual/direct actions and the agent handle multi-step or language-heavy ones.
4. **Clumsy references**: pointing at a specific item on screen is trivial with a mouse, but in a separate chat window you have to describe it in words.

## Sharing State Inside One Container

If a web app exposes both its visual UI and its MCP server from the same frontend, both sides read and write the exact same state. Every change made by the agent appears immediately on screen, and any item you select or click in the UI can be passed straight to the agent as structured context.

For web apps, the natural place to host this is the **browser**. In practice, what we call an "agentic browser" here is simply the combination of two tools people already use side by side every day: a normal web browser and a classic agent app (like Claude, ChatGPT, or OpenCode). Because the browser already runs every web app and holds your authenticated sessions, it can provide the agent panel once, and web apps simply plug into it instead of each site building its own chatbot, model selector, and API settings.

More generally, this idea is not limited to browsers or web apps—it applies to **any application with a graphical interface**, including **native desktop apps**. For native software, the container is the **operating system**. An OS-level equivalent would combine the OS window manager with a system agent panel attached to any native app that chooses to expose an MCP contract, using whichever AI provider the user configured in the OS. Apps that do not expose tools simply stay normal apps—no screen scraping needed.
