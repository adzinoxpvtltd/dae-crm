# Phase 1 implementation report

## Starting point
The Obsidian Luxury tokens, shell and page redesign were already delivered in commit `29c5684`, **including business pages that this brief assigns to later phases**. They were left as they are. Phase 1 here closes the shell and foundation gaps against this brief.

## Implemented
- Semantic token names, interactive surface `#1b2028`, separate overlay, sidebar and header tokens
- Phone menu rebuilt on a native dialog: focus kept inside, Escape, focus returned, scroll locked, closes on navigation and when the screen widens
- Collapsed sidebar: list scrolls on short screens, tooltips float above it, links keep accessible names, Up and Down move between items
- Header: page name on phones, quick actions ordered by area, menus keyboard operable
- Notifications: kind label and icon, "New" marker (stored in the browser), error state with retry, fits phone screens
- Search: loading rows, active row scrolls into view, 44px trigger on phones
- Theme: cross-fade, browser bar colour follows
- Background light no longer moves

## Dependencies
None added or removed.

## One change outside the shell
`#content .grid > * { min-width: 0; }`: at 320px the dashboard was 22px wider than the screen. The rule lets grid columns shrink without editing page files.

## Deferred
- Phase 2 and later page work
- A read state for notifications on the server (the API has none)
- Unsaved-change warnings on forms
