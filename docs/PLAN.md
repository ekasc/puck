# Puck plan

## Milestone 1 — protocol and project reset

- [x] Inspect Hermes docs, source, existing web/desktop clients, gateway protocol, voice, auth, sessions, approvals, profiles, and cron surfaces.
- [x] Write `docs/HERMES_PROTOCOL.md`.
- [x] Write `docs/ARCHITECTURE.md`.
- [x] Keep Expo starter as foundation (do not replace with Vite).
- [x] Switch package management to pnpm.
- [x] Verify `pnpm install` and `pnpm exec tsc --noEmit` on Expo foundation.

Check: repo retains Expo + Expo Router + React Native Web and remains capable of targeting native iOS later.

## Milestone 2 — constrained NativeWind foundation

- [x] Add NativeWind + tailwindcss 3.4 (babel.config.js, metro.config.js, tailwind.config.js, src/global.css).
- [x] Define constrained Puck tokens in `src/styles/tokens.ts` and `tailwind.config.js` (colors, spacing, radii, typography).
- [x] Add light/dark/system theme support via Expo theming + NativeWind.
- [x] Document token usage and prohibit arbitrary values.

Check: styling uses NativeWind tokens only; no arbitrary colors or spacing in components.

## Milestone 3 — Expo Router shell and navigation

- [x] Keep Expo Router (`src/app/_layout.tsx`, `src/app/index.tsx`, `src/app/explore.tsx`).
- [x] Verify React Native Web is configured (`react-native-web` dependency, `src/app/app-tabs.web.tsx`).
- [x] Install TanStack Query and Zustand.
- [x] Provide QueryClient at root and example Zustand store.
- [x] Verify web target builds (`pnpm exec expo export --platform web`).

Check: `expo export --platform web` succeeds and project can still target native Expo via `pnpm start` / `expo start --ios/--android`.

## Milestone 4 — Hermes connection

- [ ] Implement typed JSON-RPC client over `WS /api/ws`.
- [ ] Implement REST helper with Hermes base URL and auth strategy.
- [ ] Implement connection states, bounded backoff, stale connection detection, and diagnostics.
- [ ] Implement status/version/capability probes from real Hermes responses.
- [ ] Verify the remote auth path for separately hosted Puck; document any Hermes change required.

Check: Settings can connect to Hermes, show status/version/capabilities, and reconnect after socket close.

## Milestone 5 — chat v1

- [x] List sessions from Hermes.
- [x] Open/resume sessions and fetch message history.
- [x] Create a session and submit prompts.
- [x] Render streaming assistant responses with correct unscoped-event session pinning.
- [x] Render markdown, code blocks, terminal output, diffs, and file references well enough for coding sessions.
- [x] Render tool lifecycle semantically with lazy details.
- [x] Render clarify, approval, sudo, and secret prompts.
- [x] Implement approve/deny, interrupt, and steer/follow-up where Hermes supports it.
- [x] Handle uncertain writes explicitly after disconnects.

Check: a real Hermes coding conversation is usable end-to-end, including streaming, tool output, approval/deny, and reconnect/resume.

## Milestone 6 — local cache and command palette

- [x] Add IndexedDB cache for session metadata and user/assistant messages.
- [x] Add cache clear/resync path.
- [x] Evaluate and add a lightweight search library.
- [x] Index titles and user/assistant messages; exclude tool output.
- [x] Implement `Cmd+K` search and commands.

Check: session/message search is fast locally and keyboard navigable.

## Milestone 7 — Bots/profiles

- [ ] List Hermes profiles/Bots.
- [ ] Inspect Bot/profile basics: name, model, active/current work where available.
- [ ] Select Bot/profile for a new session.
- [ ] Start and resume profile-scoped conversations.

Check: Puck can start a conversation with a selected Hermes Bot/profile without implementing full Bot administration.

## Milestone 8 — Activity

- [ ] Show running sessions/work.
- [ ] Show active tools and pending approvals.
- [ ] Show recent completed work and failures.
- [ ] Include cron/routine runs where Hermes exposes enough data.
- [ ] Provide expandable protocol/debug details outside the default view.

Check: Activity answers “what is Hermes doing right now?” without raw protocol spam.

## Milestone 9 — dictation

- [ ] Implement microphone permission flow.
- [ ] Record one-shot audio prompts.
- [ ] Transcribe through safe browser/device or Hermes STT endpoint.
- [ ] Insert/send transcribed text as a normal prompt.
- [ ] Handle denial, silence, and STT failure.

Check: tap mic, speak once, send normal Hermes message.

## Milestone 10 — continuous voice

- [ ] Implement voice state machine.
- [ ] Add audio level display, VAD, silence detection, mute, stop/end.
- [ ] Send transcribed turns to Hermes.
- [ ] Speak Hermes responses with browser TTS or Hermes TTS.
- [ ] Return to listening automatically after speaking.

Check: natural multi-turn conversation without tapping mic every turn.

## Milestone 11 — push notifications

- [ ] Add Web Push service worker handling and deep-link routing.
- [ ] Create tiny Go daemon under `notify/`.
- [ ] Store subscriptions if persistence is necessary.
- [ ] Receive/poll Hermes notification-worthy events.
- [ ] Send approval, completion, failure, routine, and important Bot result notifications.
- [ ] Expire invalid subscriptions and expose minimal health diagnostics.

Check: iPhone/Mac receive approval and completion notifications and open the right Puck context.

## Milestone 12 — device polish and v1 verification

- [ ] Test actual iPhone Safari/Home Screen behavior.
- [ ] Fix safe areas, keyboard/composer behavior, visual viewport, resume after sleep, microphone behavior, Tailscale reconnect, and push.
- [ ] Polish desktop keyboard flow, command palette, code viewing, split layout, search, and activity inspection.
- [ ] Add focused tests for Hermes client, event parsing, reconnect, approvals, search, and voice state machine.
- [ ] Add E2E flows against a Hermes test instance.

Check: Puck satisfies the v1 success list in the product brief.
