---
name: Dun
description: "A warm kitchen timer: big round digits, a dial that drains, one obvious next step."
colors:
  bg: "#fbf3e5"
  bg-raised: "#fff3dd"
  bg-sunken: "#ffe8bd"
  fg: "#49301d"
  fg-muted: "#775237"
  fg-faint: "#a07d5c"
  border: "#efd9b9"
  accent: "#a05c0b"
  accent-fg: "#fbf3e5"
  soft: "#e2a964"
  container: "#f5cd93"
  on-container: "#49301d"
  shape: "#f5cd93"
  shape-ink: "#49301d"
  shape-accent: "#a05c0b"
  dial: "#dd8c20"
  ringing: "#b93a22"
  ringing-bg: "#f5cd93"
  alarm: "#b93a22"
  alarm-fg: "#fbf3e5"
  alarm-shape: "#cd5d3e"
  overdue: "#775237"
  overdue-bg: "#ffe8bd"
  ok: "#55702f"
  focus: "#49301d"
  ink: "#49301d"
  on-ink: "#fbf3e5"
  canvas-ringing: "#f0c487"
  bg-dark: "#171615"
  bg-raised-dark: "#232120"
  bg-sunken-dark: "#302d2b"
  fg-dark: "#f1ece6"
  fg-muted-dark: "#b9b2ab"
  fg-faint-dark: "#8b847d"
  border-dark: "#403c39"
  accent-dark: "#eb984f"
  accent-fg-dark: "#241805"
  soft-dark: "#6b625c"
  container-dark: "#3d3936"
  on-container-dark: "#f1ece6"
  shape-dark: "#f8c69a"
  shape-ink-dark: "#4c2e1e"
  shape-accent-dark: "#a85410"
  dial-dark: "#e08226"
  ringing-dark: "#ff9f86"
  ringing-bg-dark: "#49362c"
  alarm-dark: "#a8321c"
  alarm-shape-dark: "#c4532f"
  overdue-dark: "#b9b2ab"
  overdue-bg-dark: "#302d2b"
  ok-dark: "#b7cf86"
  focus-dark: "#f1ece6"
  ink-dark: "#f1ece6"
  on-ink-dark: "#2b2725"
  canvas-ringing-dark: "#2e221b"
typography:
  digits:
    fontFamily: "Google Sans Flex, Segoe UI, sans-serif"
    fontWeight: 800
    fontStretch: "103%, narrower as the time gets longer"
    fontVariation: "ROND 100"
  title:
    fontFamily: "Google Sans Flex, Segoe UI, sans-serif"
    fontWeight: 750
    fontVariation: "ROND 100"
  body:
    fontFamily: "Google Sans Flex, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "Roboto, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
rounded:
  radius: "18px"
  radius-sm: "12px"
  radius-row: "6px"
  radius-card: "41px"
---

# Design System: Dun

The source is the Figma file "Dun"; its light screens are the reference. The dark
palette isn't drawn there: it is derived from the light one. The values above are
the ones in `src/app.css`, where a `-dark` name is the same variable in the dark
theme. `.impeccable/` records the earlier teal design and no longer applies.

## Principles

- **A kitchen timer.** Amber, cream and dark brown; the dial from the logo;
  digits big enough to read across a room.
- **Material 3 Expressive.** Connected button groups, shapes that change when
  pressed or selected, a split button, a slider that unfolds from it.
- **Leave out the obvious.** Text is for what can't be guessed from any other
  timer app. Icon buttons carry an accessible name instead of a caption. A
  running timer isn't labelled "Running"; a snoozed one is labelled "Snoozed".
- **States stay distinct.** Ringing, snoozed, held, running, paused and ready
  each look different, and a quieter look never means done.

## Color

Use the CSS variables, never a light value directly.

- `accent` for the main action and the running dial, `container` and `soft` for
  the steps around it (connected buttons, chips, the tab bar).
- `alarm` fills the card of a timer that is ringing here and now, and nothing
  else but errors and count badges. Snoozed and held timers use `ringing-bg`.
- While a timer rings unanswered, `data-timer-overdue` warms the canvas behind
  everything. Text placed straight on it uses `canvas-fg`. The cards keep their
  own colors.
- `ink` is the snackbar, the slider's bubble and Pause in full screen.

In the dark theme the surfaces and quiet buttons are a warm gray, not brown.
Amber is kept for what can be pressed and what is running, red for ringing.

`data-theme="light"` and `"dark"` win over the system preference.

## Type

Google Sans Flex carries digits, names and text; Roboto labels buttons and tabs.
Both are self-hosted (see `public/fonts/ORIGIN.md`).

Digits are tabular so a running clock never jitters. A longer time gets a
narrower cut of the font before it gets a smaller size: that is what lets
`1234:30:00` share a card with `5:00`. Hours go up to 9999 and are never turned
into days.

## Layout

One centered column, at most 720px wide, 11px from the edge, with 6px between
cards. The smallest supported window is 360×480.

- **Android:** a tab bar along the bottom, the main action floating above it.
- **Windows:** the tabs are connected buttons under the logo, with quick add
  below them (Ctrl+K).
- **Short windows and sideways phones** (up to 640px high): the ringing card drops
  its dial so that Done stays in view.

Ringing timers come first, then running and paused ones, newest first, then the
rest. Pausing, renaming or ticking never reorders them.

## Components

- **Timer card.** Dial left, name and time right, three connected buttons under
  the time: reset, a minute more, pause. A tap anywhere else fills the screen.
  Ringing swaps to a tall alarm card with Snooze, Done and Restart. A timer that
  isn't running is a flat row with only a play button.
- **Dial.** Drains with the remaining fraction, moving steadily between ticks.
- **New timer.** A split button. Tap for the sheet; the arrow for presets; drag
  left and it becomes a slider from ✕ to 60 minutes that starts a one-off on
  release. Releasing on ✕ makes nothing.
- **One-off.** Has no name and, in place of reset, a ✕ that cancels it with Undo.
  It leaves every list when it's over. Naming it keeps it.
- **Full screen.** The digits fill the screen, each unit on its own line upright
  and all on one line sideways. The color level sinks with the time, inverting
  the digits as it passes. The controls fade after three seconds while running.
  Paused, the surface is flat and still. The screen stays on.
- **Duration field.** Three boxes; the focused one is a filled pill. Hours takes
  four digits and widens for them. Up/Down and the wheel step, Shift by ten.
- **Sheets.** From the bottom on phones, with a handle to drag them away.
- **Snackbar.** Dark brown, with Undo for anything that removes something; the
  main action moves up to make room.
- **Reminder card.** Same bones as a timer: badge left, name, when, and time left,
  Done as a tall button on the right. Ringing uses the alarm card with Snooze and
  Done. Overdue ones that aren't ringing stay under Today.
- **Countdown card** keeps the color each one was given. Tapping fills the screen.
- **Full-screen countdown.** A picture first: four looks drawn as one SVG
  (`src/lib/countdownScene.ts`), so what is shared is exactly what is shown.
  Colors come from the countdown's own; text on them is cream or dark brown,
  whichever reads.
- **Badge.** A cookie shape behind an icon marks the state of a card or the
  subject of a page. Rows use a rounded square instead.
- **Rows.** Settings and form options are grouped rows with 3px between them; only
  the group's outer corners are round. A second line only says what the title
  can't.
- **Settings** is a short list of pages. Back leaves one page at a time.
  A colored panel at the top of a page is for the one thing that needs doing.

## Motion

Motion explains a change someone caused or needs to notice. Nothing loops except
the clock itself. Tokens are in `:root` (`--ease-out`, `--spring`, `--dur-fast`,
`--dur`, `--dur-slow`) and `src/lib/motion.ts`; reduced motion makes everything
instant.

## Accessibility

- Touch targets are at least 44px on phones, even where the drawn shape is
  smaller.
- Focus is a two-pixel outline, never removed.
- State changes are announced politely; the ticking digits are not.
- Everything the slider, swipe and long press do can also be done from the sheet,
  the buttons or the keyboard.
