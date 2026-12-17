# Constellate

A gamified relationship app that gives polyamorous people the same connection tools monogamous couples have — built for the realities of non-monogamy.

![Login screen](docs/login-screen.png)
![Planet screen](docs/planet-screen.png)

## Features
- Google SSO authentication with JWT session management
- Partner connections via unique invite codes
- Shared streaks and Stardust points across partnerships
- Support for multiple relationship styles (hierarchical, non-hierarchical, relationship anarchy, parallel)
- Shared Google Calendar integration
- Daily connection questions per partnership
- Daily self-love prompts for your personal planet
- Planet design store with custom skins
- Affection sending between partners
- Mood updating, sharing, and tracking
- Special dates tracker

## Tech stack
React Native (Expo SDK 54), Django 6.0, Django REST Framework, PostgreSQL 15, Docker Compose

## Getting started

Requires Docker and Node.js.

```bash
git clone https://github.com/2017eerickson/constellate.git
cd constellate
docker compose up --build
```

In a separate terminal:
```bash
cd client
npm install
npm run ios
```

Backend runs at http://localhost:8000

| Variable | Description |
|---|---|
| `POSTGRES_DB` | Database name |
| `POSTGRES_USER` | Database user |
| `POSTGRES_PASSWORD` | Database password |
| `DATABASE_HOST` | Database host (use `db` for Docker) |
| `DATABASE_PORT` | Database port (default `5432`) |
| `GOOGLE_OAUTH_CLIENT_ID` | Google OAuth web client ID |
| `DJANGO_SECRET_KEY` | Django secret key |

## Tests

```bash
docker compose exec backend python manage.py test
```

## Technical decisions

**Problem:** App needs smooth zoom transitions and continuous planet orbits that can't drop frames during re-renders or API calls.
**Solution:** Chose Reanimated — the only option that runs animations on the UI thread. It has native Skia integration and keeps animation and logic on separate threads so neither suffers from contention.

**Problem:** The celestial UI (planets, glows, orbital paths, particle fields) can't be built with standard React Native views.
**Solution:** Chose Skia — GPU-rendered shapes, gradients, blur, and shaders through a declarative React API. Lottie can't do data-driven graphics, SVG gets hacky with glow/blur effects, and Skia is the only graphics library with native Reanimated integration.

## Bugs documented

**Bug:** After extracting a `<LoadingState>` wrapper component that conditionally renders a spinner or its children, the app crashed with "Cannot read property of null" on `partnership.initiator` — even though `LoadingState` was supposed to prevent rendering when `partnership` was null.

```jsx
<LoadingState loading={!partnership}>
  <Text>{partnership!.status}</Text>
</LoadingState>
```

**Root cause:** JSX compiles to `React.createElement()` calls, and JavaScript evaluates all function arguments before calling the function. So `partnership!.status` runs immediately — before `LoadingState` ever checks the `loading` prop. A parent component can choose not to render children, but it can't prevent them from being evaluated.

**Fix:** Early return before the JSX so the null access is never reached:

```jsx
if (!partnership) {
  return <LoadingState loading error={...}><></></LoadingState>;
}

// partnership is guaranteed non-null here
return <Text>{partnership.initiator.id}</Text>;
```

**Takeaways:**
1. Conditional wrapper components don't prevent child expressions from running — JSX is function calls, not templates.
2. Non-null assertions (`!`) only silence TypeScript; they're stripped at runtime and provide zero null protection.
3. Early returns are the safest null-guarding pattern — they provide both runtime protection (code below never executes) and compile-time narrowing (TypeScript deduces the variable is non-null past the return).
4. Always validate on the backend too — the frontend UI may guard against bad state, but endpoints need their own protection against direct external requests.

## Roadmap
- [ ] Push notifications for streak reminders
- [ ] Shared playlist
- [ ] Shared pet
- [ ] Gift giving
- [ ] Shared photo album
