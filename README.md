# Puck

Puck is a private, voice-first and chat-first client for Hermes Agent. Hermes runs remotely and remains the source of truth for sessions, messages, Bots/profiles, tools, approvals, memory, and model configuration.

Puck is a **PWA-first Expo application** — web is the primary target, but the Expo architecture is retained so a native iOS app can be added later without a rewrite.

## Stack

- Expo
- Expo Router
- React Native
- React Native Web
- TypeScript (strict)
- NativeWind
- TanStack Query
- Zustand
- pnpm

Do not use Vite as the app framework, StyleX, or Tailwind CSS directly. Styling is via NativeWind with the constrained Puck token system in `src/styles/tokens.ts` and `tailwind.config.js`.

## Development

```bash
pnpm install
pnpm start        # expo start (scan QR, or press w for web)
pnpm run web      # web only
pnpm exec tsc --noEmit
pnpm exec expo export --platform web
```

## Tokens

Approved design tokens live in `src/styles/tokens.ts` and `tailwind.config.js`:

- colors: background, surface, surfaceRaised, surfaceMuted, foreground, foregroundMuted, border, borderStrong, accent, accentMuted, danger, warning, success, info
- spacing: xs, sm, md, lg, xl, 2xl
- radii: sm, md, lg, xl, full
- typography: caption, label, body, heading, title, display, mono

Compose `className` from these tokens. Do not use arbitrary values like `bg-[#151619]` or `p-[13px]` unless a documented component-specific reason exists.

## Docs

- `docs/HERMES_PROTOCOL.md`
- `docs/ARCHITECTURE.md`
- `docs/PLAN.md`
