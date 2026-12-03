# Interaction Patterns

When a visual UI and an MCP server live in the same frontend and share the same state, several interaction patterns become natural. The two example apps in `examples/` — **Wayfarer** (a trip planner) and **Ledger** (a monthly budget tracker) — demonstrate most of them in practice.

## 1. Dynamic, State-Dependent Tools and Resources

Because the MCP server runs inside the frontend, its tools and resources do not have to be static—they can change dynamically based on the current state of the app:

- **Login-gated capabilities**: an agent can never attempt actions that require authentication if the user has not signed in through the page first.
- **View-specific tools**: the active toolset can adapt to what the user is currently looking at, loading specialized tools for the current view or workflow and removing them when they are no longer relevant, instead of cluttering the agent's context with every possible tool up front.

In the demo, before you sign in to Wayfarer, the app exposes only a single tool: `wayfarer_auth_required`. As soon as you log in or create an account in the UI, Wayfarer enables all itinerary tools and `@` resources and notifies the browser, so the same open chat immediately gets access to them without restarting the session.

## 2. Sensitive Data Stays in the UI

Sensitive information that should never be shared with an agent—such as passwords, API keys, or payment details—can be entered directly through the graphical interface, completely invisible to the agent. The agent never sees the raw input in its prompt or context; it only interacts with the resulting app state. In Wayfarer, for example, login credentials stay entirely inside the page's sign-in form.

## 3. Human-Only Confirmation and Extra Input for Dangerous Actions

When an agent tries to run a risky or irreversible action, the app can pause the tool call and ask for confirmation—or extra information—directly inside the GUI, ensuring that only the user can approve or complete it.

In the demo, if the agent tries to delete or modify a confirmed booking in Wayfarer (such as the hotel) or a paid expense in Ledger, the tool pauses and opens a confirmation modal inside the app UI. You approve or cancel visually, and if you cancel, the tool reports that decision back to the agent.

## 4. Live Visual Updates

Wayfarer starts with only booked essentials (flight and hotel) and an empty Day 2. When you ask the agent to fill out the itinerary, activities appear immediately in the 3-column **All Days** view and on the **Lisbon map**. Because both sides use the same frontend and API rules, time overlaps are rejected for both human edits and agent tool calls.

## 5. Pointing Instead of Describing (`UI → Chat`)

Instead of describing an activity or budget state in text:

- **Attach** sends the selected trip, day, activity, or budget overview straight into the chat composer as a chip.
- **Alternative** (on an activity) and **Suggest** (on Pre-Trip Prep) draft a prompt with the relevant resource already attached so you can edit or send it right away.
- **Optimize Day** sends the active day and its weather directly to the agent to reorder flexible activities.

## 6. Working Across Two Unrelated Apps

Wayfarer and Ledger have separate backends, separate databases, and no shared code or identifiers. When both are open in two tabs inside AgenticBrowser, the agent can read estimated costs from Wayfarer, add them as planned expenses in Ledger, see that the monthly limit is exceeded, and then adjust flexible activities in Wayfarer and update Ledger until the budget is back under the limit.
