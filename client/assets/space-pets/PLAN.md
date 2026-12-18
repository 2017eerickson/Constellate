# Space Pets: build plan

Handoff for building Constellate's space pets: a cat and a dog that ride in a flying-saucer spaceship. Users can feed, play with and pet them, and can change their fur color, eye color and accessories.

Stack: Expo + React Native + TypeScript frontend, Django REST Framework + PostgreSQL backend. Tests: Jest, pytest, Maestro.

All the art is in this folder, and it's final. Build from these files and don't redraw anything.

---

## 1. What's in this folder

```
space-pets/
  PLAN.md                 ← this file
  pet-options.json        ← every fur color, eye color and accessory, plus the defaults
  pets/
    cat.svg               ← the cat, every body part a named layer
    dog.svg               ← the dog, same structure
  ship/
    ship.svg              ← the saucer, split into ship-back and ship-front
  accessories/
    striped-beanie.svg    (head)
    top-hat.svg           (head)
    pilot-goggles.svg     (head)
    space-helmet.svg      (head)
    checkered-bandana.svg (neck)
    tie.svg               (neck)
    star-collar.svg       (neck)
    sweater.svg           (neck)
```

### Shared coordinate space
Every file uses `viewBox="50 80 700 680"`. Pets, ship and accessories line up exactly when you stack them, with no offsets or scaling. Keep this viewBox on the single `<Svg>` that holds them all.

### Draw order (back to front)
1. `ship-back` (hull, deck, antenna, sprouts)
2. the pet (`pet` group from cat.svg or dog.svg)
3. `ship-front` (dome outline and glass shine)

Everything outside the outlines is transparent, including the inside of the dome, so the app background shows through.

### Named layers
- **cat.svg:** `tail`, `tail-tip`, `body`, `chest`, `legs`, `slot-neck`, `paw-left`, `paw-right`, `head`, `ear-left`, `ear-right`, `face`, `muzzle`, `forehead-mark`, `eyes`, `eye-left`, `pupil-left`, `eye-right`, `pupil-right`, `nose`, `mouth`, `whiskers`, `slot-head`
- **dog.svg:** `tail`, `body`, `chest`, `legs`, `slot-neck`, `paw-left`, `paw-right`, `head`, `face`, `ear-left`, `ear-right`, `muzzle`, `eyes`, `eye-left`, `pupil-left`, `eye-right`, `pupil-right`, `nose`, `tongue`, `mouth`, `slot-head`
- **ship.svg:** `ship-back` (`hull`, `deck`, `antenna`, `antenna-light`, `sprouts`) and `ship-front` (`dome-outline`, `dome-shine`)

### Accessory slots
- `slot-head` sits **inside** the `head` group, so a hat moves with the head.
- `slot-neck` sits **inside** the `body` group, so a collar or sweater moves with the body.
- A pet can wear at most one head accessory and one neck accessory at a time.

This nesting matters for animation. Keep these slots inside their groups when you convert the art.

### Color tags
Shapes are tagged with classes so recoloring is just swapping values:
- `fur-main`, `fur-light` (both pets), `fur-dark` (dog's ears only)
- `eye-iris` (both eyes)

Outlines are always `#1E1A2E`. Never recolor them.

The striped beanie, checkered bandana and sweater fill with SVG `<pattern>`s. Their ids are already unique (`striped-beanie-stripes`, `checkered-bandana-check`, `sweater-stripes`), so they won't clash if several are on screen. `react-native-svg` supports `<Pattern>`.

---

## 2. Options (source of truth: `pet-options.json`)

**Defaults:** cat = Tuxedo fur with green eyes; dog = Golden fur with green eyes. No accessories.

**Cat fur:** Orange tabby, Tuxedo, White, Black, Lilac
**Dog fur:** Golden, Chocolate, Black and white, White, Lilac
**Eyes (both pets):** Blue, Green, Brown, Gold
**Head accessories:** Striped beanie, Top hat, Pilot goggles, Space helmet
**Neck accessories:** Checkered bandana, Tie, Star collar, Sweater

Copy `pet-options.json` into the app (e.g. `src/features/pets/petOptions.ts`, typed) and generate everything from it. Don't hard-code colors in components. Store option **ids**, never hex values, so palettes can change later without a data migration.

---

## 3. How the animation works (read this before building)

Ericka chose **Lottie**. One limit shapes the build: lottie-react-native plays a pre-made animation and can recolor layers, but it **can't swap in an accessory that follows the pet's head**. If the pet's body moved in Lottie, a hat drawn on top would float in place while the head bobbed.

So the build is split:

| Part | Tool | Why |
|---|---|---|
| The pet itself (idle, eat, play, pet reactions) | `react-native-svg` + `react-native-reanimated` | Body parts move, and accessories in `slot-head`/`slot-neck` move with them. Colors are just props. |
| Effects layered on top (hearts, food, crumbs, sparkles, ball) | `lottie-react-native` | Fun one-off effects with no customization, which is exactly what Lottie is good at. |

Install with `npx expo install react-native-svg react-native-reanimated lottie-react-native` so Expo picks compatible versions. Follow Reanimated's Babel/setup steps for the installed version.

**Lottie effect files** (`assets/lottie/`): `hearts.json`, `food-bowl.json` (or crumbs), `sparkles.json`, `ball.json`. Ericka sources these from LottieFiles or makes them in LottieFiles Creator. Check each file's license before shipping. Use a simple placeholder until the real files arrive, so the build isn't blocked.

If Ericka later wants the pet body itself in Lottie, the cost is one Lottie file per pet per accessory combination, or no head and body motion. Raise this with her before going that way.

---

## 4. Frontend tasks

### 4.1 Convert the art to components
- Hand-convert `pets/cat.svg`, `pets/dog.svg` and `ship/ship.svg` into TSX with `react-native-svg` (`Svg`, `G`, `Path`, `Ellipse`, `Circle`, `Rect`, `Polygon`, `Pattern`, `Defs`). **Don't use an svg-transformer import.** It turns the file into one flat component, so the parts can't move.
- Keep every named layer from section 1 as its own `G` (or element), with the same name as a comment or testID.
- Swap the tagged fills for props: `furMain`, `furLight`, `furDark`, `eyeIris`.
- Turn each accessory into a small component (`TopHat`, `Sweater`, …) that renders its shapes. Export an `ACCESSORIES` map keyed by option id → `{ slot, Component }`.

### 4.2 `<SpacePet />`
```ts
type SpacePetProps = {
  species: 'cat' | 'dog';
  fur: FurId;              // from petOptions
  eyes: EyeId;
  head?: HeadAccessoryId | null;
  neck?: NeckAccessoryId | null;
  inShip?: boolean;        // default true: draws ship-back, pet, ship-front
  size?: number;           // rendered width in px; height keeps the 700:680 ratio
  action?: PetAction | null; // 'feed' | 'play' | 'pet'; plays once, then back to idle
  onActionEnd?: () => void;
};
```
- One `Svg` with `viewBox="50 80 700 680"`. Render ship-back → pet → ship-front.
- Render the chosen head accessory inside the head group and the neck accessory inside the body group.
- Wrap the moving groups with `Animated.createAnimatedComponent(G)` and drive them with `useAnimatedProps`.

### 4.3 Animations (Reanimated)
Pivot points are in the shared coordinate space:

| Part | Pivot (x, y) |
|---|---|
| Cat tail | 462, 530 |
| Dog tail | 458, 527 |
| Head (both) | 400, 428 |
| Cat ears | left 368, 336 / right 432, 336 |
| Dog ears | left 346, 334 / right 454, 334 |
| Eyes | blink = scaleY to ~0.1 around each eye's center (cat 376/424, 362; dog 380/420, 356) |
| Whole ship | bob ±8px on y |

**Idle** (loops): ship bobs (4s ease-in-out), body "breathes" (scaleY 1→1.02, 3s), tail sways ±8° (cat 2.5s, dog 1.2s), blink every 3–6s at random, and the antenna light pulses between `#7ED68A` and `#D9FFB0`.

**Feed** (~2s): `food-bowl` Lottie appears at the deck, the head dips 10° toward it, 3 quick chews (mouth scaleY), eyes squint happily, crumbs, then back to idle.

**Play** (~2s): `ball` Lottie bounces past, the pet hops (body and head translateY −24px with a squash on landing), the tail wags fast (±20°, 0.25s), then `sparkles`.

**Pet** (~2.5s, triggered by the Pet button, a long-press or a swipe across the pet): the head tilts 8° toward the touch, ears relax (cat ears rotate out 6°, dog ears swing), eyes close (blink held), `hearts` float up, and the tail goes slow and happy.

**Reduce motion:** check `AccessibilityInfo.isReduceMotionEnabled()` and listen for changes. When it's on, skip loops and bobbing, show each action's end pose plus a single static effect frame for ~1s, then return to the still idle pose.

### 4.4 Customize screen
- Tabs: **Fur**, **Eyes**, **Head**, **Neck**, matching the Planet Shop's tab pattern.
- A live `<SpacePet>` preview on top. Options are swatches or little thumbnails, with a "None" choice in Head and Neck.
- Save sends a PATCH to the API (5.2). Show the change optimistically and roll back on error.

### 4.5 Pet home
- The `<SpacePet>` in its ship, with three buttons: **Feed**, **Play**, **Pet**. Each one plays its action and POSTs an interaction (5.2). Disable the buttons while an action is playing.
- Accessibility: real buttons with labels ("Feed Mochi"). Each action also posts a short announcement for screen readers ("Mochi is eating").

---

## 5. Backend tasks (Django REST Framework)

### 5.1 Model
```python
class Pet(models.Model):
    owner = ...            # FK: see Open question 1
    species = models.CharField(max_length=8, choices=[("cat","Cat"),("dog","Dog")])
    name = models.CharField(max_length=40, blank=True)
    fur = models.CharField(max_length=32)          # option id
    eyes = models.CharField(max_length=16, default="green")
    head_accessory = models.CharField(max_length=32, blank=True, null=True)
    neck_accessory = models.CharField(max_length=32, blank=True, null=True)
    last_fed_at = models.DateTimeField(null=True, blank=True)
    last_played_at = models.DateTimeField(null=True, blank=True)
    last_petted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
```
- Validate `fur` against the species' list, and the accessories against their slot, in the serializer. Use a backend copy of `pet-options.json` loaded once (or a `pet_options.py` constant generated from it).
- New pets get the defaults from `pet-options.json`.

### 5.2 Endpoints
- `GET /api/pets/` lists the current user's pets.
- `POST /api/pets/` takes `{species, name?}` and creates one with defaults.
- `GET / PATCH /api/pets/<id>/` reads or changes `name`, `fur`, `eyes`, `head_accessory`, `neck_accessory`.
- `POST /api/pets/<id>/interactions/` takes `{type: "feed"|"play"|"pet"}`, updates the matching timestamp and returns the pet.
- Permissions: only the owner(s) can read or change a pet.

---

## 6. Tests
- **pytest:** serializer validation (wrong-species fur rejected, head item in the neck slot rejected), defaults on create, each interaction updates the right timestamp, permissions (another user gets 403/404).
- **Jest:** `petOptions` typing and lookups. `<SpacePet>` renders the right fills for a given fur/eye id. The accessory renders inside the head or body group. Reduce motion skips loops (mock `AccessibilityInfo`).
- **Maestro:** customize flow (change fur, eyes, head and neck → save → reopen → choices kept), and the feed/play/pet buttons each play and re-enable. Add the flows to the existing multi-file runner script.
- Keep coverage at or above the project's current level (80%+).

---

## 7. Build order
1. Options file, typed, plus the backend constant. **Done when:** both read the same ids.
2. Backend model, migrations, serializer and endpoints, with pytest. **Done when:** CRUD and interactions pass.
3. Art → TSX components, static. **Done when:** `<SpacePet>` renders every fur × eyes × accessory combination and matches the SVGs.
4. Idle animation and reduce motion.
5. Feed / Play / Pet actions with placeholder effects, plus the API calls.
6. Customize screen.
7. Swap in the real Lottie effect files.
8. Maestro flows, then a check on a real iPhone (TestFlight build) and an Android phone for smoothness.

---

## 8. Open questions for Ericka (ask before steps 2 and 6)
1. **Who owns a pet?** One pet per user, or a shared pet per relationship or constellation that every partner can feed and dress?
2. **Can a user have both a cat and a dog**, or pick one?
3. **Do pets get hungry or sad over time** (stats that drop and refill), or are interactions just for fun? This plan only stores timestamps.
4. **Are any accessories or colors locked** behind something (shop currency, streaks), like the Planet Shop?
5. **Naming:** can users name their pet? This plan includes an optional `name`.
