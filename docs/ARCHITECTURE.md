# Puck architecture

Puck is a PWA client for a remote Hermes instance. Hermes owns agent state and execution. Puck owns presentation, local cache, search index, voice UX state, and browser/device integration.

## Boundaries

### Hermes boundary

Hermes owns:

- sessions and messages
- profiles/Bots
- memory, skills, MCP, tools, routines, cron
- execution state, streaming, approvals, clarification prompts
- model configuration and provider secrets
- STT/TTS provider secrets and server-side voice providers

Puck must not duplicate or replace Hermes behavior. If Hermes lacks a feature, document the gap instead of faking canonical state locally.

### Puck boundary

Puck owns:

- PWA shell and installability
- responsive Mac/iPhone UI
- StyleX design system
- Hermes protocol client
- local disposable IndexedDB cache
- local search index over chat titles and message text
- command palette
- browser microphone capture, VAD, and voice-mode state machine
- Web Push subscription UI and service worker

Normal interactive traffic is direct:

```text
Puck PWA -> Tailscale -> Hermes
```

Do not add a Puck API proxy for chat, sessions, Bots, tools, approvals, search, or voice unless a concrete browser/Hermes constraint makes direct use impossible.

## Transport

Interactive chat uses Hermes TUI gateway JSON-RPC over `WS /api/ws`. Historical and list data can use Hermes REST endpoints where they already exist:

- sessions: `/api/sessions`, `/api/sessions/{id}/messages`
- profiles/Bots: `/api/profiles`
- cron/routines: `/api/cron/jobs`
- audio: `/api/audio/transcribe`, `/api/audio/speak`, `/api/audio/speak-stream`

The Hermes client layer lives under `src/core/hermes/` and contains no React. It exposes typed operations and typed events to UI code.

## Authentication and security assumptions

Hermes is expected to be reachable only over Tailscale and served over HTTPS/WSS with normal TLS validation. Puck still uses Hermes authentication.

Current open issue: a separately hosted Puck PWA cannot use Hermes' same-origin injected dashboard token. Remote gated mode uses cookie auth plus one-shot WebSocket tickets, but the exact login/CORS path must be verified against the target deployment before production connection UX.

Puck must never:

- hardcode or commit Hermes tokens
- disable TLS validation
- expose provider API keys in the browser bundle
- auto-approve tool actions
- blindly retry uncertain writes after network loss

Approvals are a security boundary. Puck shows the concrete command/action, target, context, and explicit approve/deny choices.

## State ownership

Use TanStack Query for server-owned state:

- sessions
- messages/history pages
- profiles/Bots
- model/options/capabilities
- cron/routines
- server metadata

Use Zustand for client/live state:

- selected destination/session/profile
- composer draft and transient send state
- connection UI state
- live stream accumulator keyed by runtime session
- voice state machine
- command palette state

Do not mirror all TanStack Query data into Zustand.

## Local cache rules

IndexedDB is a disposable cache, never canonical state.

Cache:

- session metadata
- user/assistant messages
- search metadata/index source rows

Do not cache dynamic Hermes mutation results as authority. Do not cache tool output in default search. If cache validation fails, clear and resync from Hermes.

## Search architecture

Puck search is local-first for speed and command-palette integration. It indexes:

- session titles
- user messages
- assistant messages

It excludes tool output by default. The index is rebuilt or incrementally updated from Hermes session/message sync. A lightweight browser search library may be added after a small evaluation; avoid a heavy search server or backend.

## Voice architecture

Puck owns the browser voice loop:

```text
idle -> listening -> transcribing -> sending -> thinking -> speaking -> listening
```

Browser APIs handle microphone permission, capture, audio level, VAD, silence detection, playback, mute, and stop/end controls.

STT/TTS provider selection:

1. Use safe browser/device capabilities where good enough.
2. Use Hermes server-side STT/TTS endpoints when provider secrets are required.
3. Do not call paid providers directly from the browser with long-lived secrets.

Barge-in is not required for v1.

## PWA architecture

The service worker handles only:

- app shell caching
- update behavior
- Web Push events
- minimal static asset caching

It must not aggressively cache Hermes API responses. Offline mode is shell-only: if Hermes is unreachable, Puck says it cannot reach Hermes and retries.

## Notification daemon

The only Puck server component is `notify/`, a small Go daemon for Web Push.

Responsibilities:

- store push subscriptions only if persistence is required
- receive or poll notification-worthy Hermes events
- send Web Push
- deep-link notifications into Puck routes
- expire invalid subscriptions
- expose minimal health diagnostics

It must not proxy normal Hermes API traffic, duplicate Hermes state, implement user management, or become an agent runtime.

## Future native boundary

A future native iOS client may reuse protocol concepts, domain types, session/search/Bot logic, and voice state machine ideas. Puck v1 remains a web-first PWA; do not compromise browser UX for hypothetical native reuse.
