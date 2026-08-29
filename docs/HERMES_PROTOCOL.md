# Hermes protocol notes for Puck

Sources inspected:

- `/Users/ekassinghchhabra/.hermes/hermes-agent/website/docs/developer-guide/programmatic-integration.md`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/hermes_cli/main.py`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/hermes_cli/web_server.py`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/hermes_cli/web_routers/sessions.py`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/tui_gateway/server.py`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/tui_gateway/methods_session.py`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/tui_gateway/methods_prompt.py`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/apps/shared/src/json-rpc-gateway.ts`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/apps/shared/src/websocket-url.ts`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/web/src/lib/gatewayClient.ts`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/apps/desktop/src/lib/gateway-events.ts`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/apps/desktop/src/store/prompts.ts`
- `/Users/ekassinghchhabra/.hermes/hermes-agent/ui-tui/src/gatewayTypes.ts`

## Protocol choice

Puck should use the Hermes TUI gateway JSON-RPC protocol over WebSocket for interactive chat. Hermes documentation says this is the surface for custom hosts that need sessions, slash commands, approvals, clarification, steering, interruption, and streaming events. The OpenAI-compatible HTTP API exists, but it exposes less Hermes-specific behavior and is meant for generic OpenAI clients.

Relevant source: `website/docs/developer-guide/programmatic-integration.md:37-58`, `:154-158`.

## `hermes serve`

`hermes serve` is the headless dashboard/backend mode. It sets `HERMES_SERVE_HEADLESS=1`, starts the same FastAPI server as the dashboard, and avoids building/mounting the full SPA. The WebSocket gateway remains available under `/api/ws`.

Relevant source: `hermes_cli/main.py:11029-11214`, `hermes_cli/web_server.py:17000-17027`.

## Connection flow

1. Browser loads Puck from its own Vite/PWA origin.
2. User configures a Hermes base URL reachable over Tailscale.
3. Puck probes `GET /api/status` or `GET /api/health`.
4. Puck authenticates according to the Hermes server mode.
5. Puck opens `wss://<hermes>/api/ws?<auth>`.
6. Puck sends JSON-RPC 2.0 frames to the socket.
7. Hermes sends JSON-RPC responses and `event` notifications on the same socket.
8. Puck uses REST endpoints for historical/session list data where they are already implemented and cheaper than reconstructing from live events.

WebSocket frame shape:

```json
{"jsonrpc":"2.0","id":"p1","method":"session.create","params":{}}
```

Response:

```json
{"jsonrpc":"2.0","id":"p1","result":{"session_id":"..."}}
```

Event notification:

```json
{"jsonrpc":"2.0","method":"event","params":{"type":"message.delta","session_id":"...","payload":{"text":"..."}}}
```

Relevant source: `apps/shared/src/json-rpc-gateway.ts:289-413`.

## Authentication flow

Hermes has two dashboard auth modes:

- Loopback mode: the server injects an ephemeral `window.__HERMES_SESSION_TOKEN__` into its own SPA. REST uses `X-Hermes-Session-Token`; WebSockets use `?token=<token>`.
- Gated mode: non-loopback binds require an auth gate. REST uses cookie auth. WebSockets require a fresh single-use ticket from `POST /api/auth/ws-ticket`, then `?ticket=<ticket>` on the WebSocket URL. Tickets have a 30-second TTL and are single-use.

Because Puck is a separate PWA, it cannot rely on Hermes injecting `window.__HERMES_SESSION_TOKEN__` into Puck HTML. For a remote `hermes serve` deployment, Puck should prefer gated mode and cookie/ticket auth if Hermes exposes the login flow cross-origin safely. If Hermes only supports dashboard-injected loopback tokens for direct browser clients, Puck needs a Hermes-supported token issuance/pairing path before v1; do not invent a Puck backend to bypass this.

REST auth details:

- Header: `X-Hermes-Session-Token`
- Legacy: `Authorization: Bearer <token>`
- Cookie mode: `credentials: include`

WebSocket auth details:

- Loopback/insecure: `?token=<session token>`
- Gated: `?ticket=<single-use ticket>`
- Server-spawned internal clients: `?internal=<process credential>`; not for Puck.

Relevant source: `hermes_cli/web_server.py:491-626`, `:15840-15926`, `hermes_cli/dashboard_auth/routes.py:932-950`, `hermes_cli/dashboard_auth/ws_tickets.py:1-42`, `web/src/lib/api.ts:28-224`.

## Main endpoints

Public/probe:

- `GET /api/health`
- `GET /api/status`

Gateway:

- `WS /api/ws` — JSON-RPC request/response plus events.
- `WS /api/events?channel=...` — broadcast event subscriber used by the current dashboard chat sidebar.
- `WS /api/pub?channel=...` — publisher side used by server-spawned PTY/TUI; Puck should not publish here.

Sessions REST:

- `GET /api/sessions?limit=&offset=&archived=&order=&source=&sources=&exclude_sources=&full=&profile=`
- `GET /api/sessions/search?q=&limit=&profile=&source=&sources=&exclude_sources=`
- `GET /api/sessions/{session_id}`
- `GET /api/sessions/{session_id}/latest-descendant`
- `GET /api/sessions/{session_id}/messages?limit=&offset=&order=&include_compacted=`
- `PATCH /api/sessions/{session_id}` with rename/archive/pin/read fields
- `DELETE /api/sessions/{session_id}`

Profiles/Bots:

- `GET /api/profiles`
- `GET /api/profiles/active`
- `POST /api/profiles/active`
- `GET /api/profiles/{name}/soul`
- `PUT /api/profiles/{name}/model`
- TUI gateway also exposes `profiles.list`, `profiles.create`, `profiles.describe`, `profiles.configure`, asset methods.

Cron/routines:

- `GET /api/cron/jobs`
- `GET /api/cron/jobs/{job_id}`
- `GET /api/cron/jobs/{job_id}/runs`
- `POST /api/cron/jobs/{job_id}/pause|resume|trigger`

Voice:

- `POST /api/audio/transcribe`
- `POST /api/audio/speak`
- `GET /api/audio/elevenlabs/voices`
- `WS /api/audio/speak-stream`

Model/capabilities-adjacent:

- `GET /api/model/info`
- `GET /api/model/options`
- Gateway RPC `model.options`
- Gateway RPC `config.get`, `config.set`, `setup.status`, `setup.runtime_check`

Relevant source: `hermes_cli/web_server.py` route decorators, `hermes_cli/web_routers/sessions.py`, `hermes_cli/web_routers/profiles.py`, `hermes_cli/web_routers/cron.py`, `tui_gateway/methods_*`.

## Selected JSON-RPC methods

Core interactive methods:

- `session.create`
- `session.resume`
- `session.list`
- `session.active_list`
- `session.activate`
- `session.history`
- `session.status`
- `session.usage`
- `session.title`
- `session.branch`
- `session.compress`
- `session.close`
- `session.delete`
- `session.interrupt`
- `session.steer`
- `prompt.submit`
- `prompt.background`
- `clarify.respond`
- `approval.pending`
- `approval.received`
- `approval.respond`
- `sudo.respond`
- `secret.respond`
- `command.resolve`
- `command.dispatch`
- `commands.catalog`
- `slash.exec`
- `reload.mcp`
- `reload.env`
- `process.list`
- `process.kill`
- `model.options`
- `profiles.list`

Relevant source: `website/docs/developer-guide/programmatic-integration.md:41-56`, `tui_gateway/methods_session.py`, `tui_gateway/methods_prompt.py`, `tui_gateway/methods_tools.py`, `tui_gateway/methods_profiles.py`, `tui_gateway/methods_complete.py`.

## Session lifecycle

Create:

```json
{"method":"session.create","params":{"cols":80,"title":"optional","cwd":"optional","profile":"optional","model":"optional","provider":"optional","reasoning_effort":"optional","fast":true}}
```

Returns:

```json
{"session_id":"8charid","info":{}}
```

Hermes does not persist an empty session row at create time. It creates the durable row lazily on first `prompt.submit`.

Resume:

```json
{"method":"session.resume","params":{"session_id":"...","cols":80,"profile":"optional","omit_messages":true}}
```

Returns messages, status, `running`, `inflight`, `started_at`, and canonical `session_id`. Resume follows compression continuation chains to the current tip unless `lazy` is set.

History can also be fetched over REST with `GET /api/sessions/{session_id}/messages`; default page is the latest 500 messages in chronological order.

Relevant source: `tui_gateway/methods_session.py:14-120`, `:313-420`, `hermes_cli/web_routers/sessions.py:601-654`.

## Message submission and streaming

Submit:

```json
{"method":"prompt.submit","params":{"session_id":"...","text":"hello"}}
```

Notable parameters:

- `display_kind: "hidden"` for hidden/off-screen sends.
- `interrupted: true` when client-side voice barge/stop interrupted playback.
- `truncate_before_user_ordinal`, `truncate_before_row_id`, `truncate_before_message_id`, `confirm_truncate`, `confirm_empty_truncate` for edit/regenerate. Do not keep truncation params in ordinary composer state.

Streaming events:

- `message.start`
- `thinking.delta`
- `reasoning.delta`
- `reasoning.available`
- `status.update`
- `message.delta`
- `message.interim`
- `message.complete`
- `error`

Some stream events may omit `session_id`. Existing desktop pins unscoped stream events to the session that received `message.start` to avoid misattribution after the user switches chats mid-turn. Puck must implement the same rule.

Relevant source: `tui_gateway/methods_prompt.py:268-340`, `website/docs/developer-guide/programmatic-integration.md:60-78`, `apps/desktop/src/lib/gateway-events.ts:25-157`.

## Tool lifecycle

Events:

- `tool.generating` payload: `{name?}`
- `tool.start` payload: `{tool_id, name?, args_text?, context?, todos?}`
- `tool.progress` payload: `{name?, preview?}`
- `tool.complete` payload: `{tool_id, name?, duration_s?, error?, result_text?, summary?, inline_diff?, todos?}`

Tool output can be large. Puck should render summary and status first, then lazy expandable details. `result_text` must not be indexed into default local search.

Relevant source: `ui-tui/src/gatewayTypes.ts:684-704`.

## Approval lifecycle

Approval request event:

```json
{
  "type":"approval.request",
  "session_id":"...",
  "payload":{
    "command":"sudo systemctl restart postgresql",
    "description":"dangerous command",
    "choices":["once","always","deny"],
    "allow_permanent":true,
    "smart_denied":false
  }
}
```

On receipt, the existing desktop stores the request under the runtime session. If a `request_id` is present from pending replay, it acknowledges with:

```json
{"method":"approval.received","params":{"session_id":"...","request_id":"..."}}
```

To replay after reconnect:

```json
{"method":"approval.pending","params":{"session_id":"..."}}
```

To resolve:

```json
{"method":"approval.respond","params":{"session_id":"...","choice":"once","request_id":"optional"}}
```

`choice` defaults to `deny` server-side if omitted. Puck should always send an explicit choice. Do not retry approval mutations automatically if the socket dies after send; show outcome unknown.

Relevant source: `apps/desktop/src/store/prompts.ts:70-155`, `tui_gateway/methods_prompt.py:1454-1506`, `ui-tui/src/gatewayTypes.ts:710-720`.

## Clarification, sudo, and secret lifecycle

Events:

- `clarify.request` payload: `{request_id, question, choices|null}`
- `sudo.request` payload: `{request_id}`
- `secret.request` payload: `{request_id, env_var, prompt}`
- `sudo.expire` / `secret.expire` payload: `{request_id}`

Responses:

- `clarify.respond` with answer payload handled by gateway `_respond`
- `sudo.respond` with `password`
- `secret.respond` with `value`

Existing Hermes allows late responses for these prompts to avoid reconnect races causing raw errors.

Relevant source: `tui_gateway/methods_prompt.py:1400-1451`, `ui-tui/src/gatewayTypes.ts:705-723`.

## Bots / profiles

Hermes profiles are the closest current upstream concept to Puck Bots. Profiles have separate config, skills, memory, MCP, state DB, model settings, and assets. Existing plugin code named `hermes-bots` uses profile-scoped requests and session pinning, but v1 Puck should treat profile listing, profile selection, and profile-scoped `session.create`/`session.resume` as the stable base.

Profile APIs:

- REST `GET /api/profiles`
- REST `GET/POST /api/profiles/active`
- RPC `profiles.list`
- RPC `profiles.describe`
- RPC `session.create {profile}`
- RPC `session.resume {profile}`

Limit: need another pass over `apps/desktop/src/plugins/hermes-bots/plugin.js` before implementing richer Bot administration.

Relevant source: `hermes_cli/web_routers/profiles.py`, `tui_gateway/methods_profiles.py`, `tui_gateway/methods_session.py:38-43`, `:322-325`.

## Routines / cron

Cron is exposed over REST routers and gateway `cron.manage`. Puck Activity should initially read routine/job metadata from REST and correlate run sessions by source/session IDs. Notification daemon should subscribe to Hermes events where available, or poll focused cron/session surfaces only if Hermes lacks a push/event hook for completed background work.

Relevant source: `hermes_cli/web_routers/cron.py`, `tui_gateway/methods_tools.py:1676`.

## Voice support

Hermes currently exposes server-side STT/TTS endpoints:

- `POST /api/audio/transcribe`: accepts base64 `data_url`; returns `{ok, transcript, provider}`. Empty transcript is normal and returned as `""`.
- `POST /api/audio/speak`: accepts text; returns `{ok, data_url, mime_type, provider}`. Provider secrets stay server-side.
- `WS /api/audio/speak-stream`: client sends text frames and `{done:true}`; server returns a JSON `start` frame, binary PCM frames, then JSON `end`; may send `{type:"fallback"}` if streaming unsupported.

Hermes also has gateway voice events and RPC shapes:

- `voice.status`
- `voice.transcript`
- `VoiceToggleResponse`
- `VoiceRecordResponse`

Puck v1 should implement browser-owned recording, VAD, and loop state, using Hermes STT/TTS endpoints by default when device APIs are insufficient. Do not put provider API keys in Puck.

Relevant source: `hermes_cli/web_server.py:4973-5304`, `ui-tui/src/gatewayTypes.ts:402-418`, `:639-644`.

## Reconnect behavior

Existing shared client has connection states: `idle`, `connecting`, `open`, `closed`, `error`; default connect timeout is 15s and request timeout is 120s. On close it rejects all pending calls.

Puck must add bounded exponential reconnect, then resync:

1. Refresh auth/ticket.
2. Reopen `/api/ws`.
3. Re-fetch `GET /api/status` or gateway readiness.
4. For selected session, call `session.resume` or fetch latest descendant/messages.
5. Replay pending approvals with `approval.pending`.
6. Reconcile live active sessions with `session.active_list`.

Never blindly retry uncertain writes: `prompt.submit`, `approval.respond`, destructive slash commands, schedule mutations.

Relevant source: `apps/shared/src/json-rpc-gateway.ts:37-45`, `:123-243`, `:435-457`, `apps/desktop/src/store/prompts.ts:129-155`.

## Limitations / unstable areas

- Direct Puck-to-Hermes auth from a separately hosted PWA is the main open risk. Hermes' current browser client assumes either same-origin injected token or gated cookie auth plus WS tickets. Confirm remote gated login/CORS behavior before implementing production connection UX.
- `/api/events` is a dashboard PTY sidecar path, not the primary Puck protocol. Use `/api/ws` first.
- Some stream events may be unscoped; Puck must port the desktop session-pinning rule.
- Approval request event type in `ui-tui/src/gatewayTypes.ts` omits `request_id`, while pending replay includes it. Treat it as optional and parse defensively.
- Full Bot administration is broader than profile list/select and requires a dedicated pass over the Hermes Bots plugin.
- The OpenAI-compatible API has `/v1/capabilities`, but the Hermes-aware gateway capability shape is spread across status/config/model/setup RPCs. Puck should define its own capability detection adapter from real responses.
