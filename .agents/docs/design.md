# Design system

[← docs index](index.md)

Both clients render the same pastel design. Change the tokens below in
`android/app/src/main/java/app/elek/elek/ui/theme/Theme.kt` and
`ios/elek/Common/DesignSystem.swift` together, with the same hex values; a
screen-only color is a bug. The design is light-only on purpose: the palette is
tuned for one appearance, so `ElekTheme` ignores the system dark setting and
Android declares `forceDarkAllowed=false`.

## Color

| Token | Hex | Use |
| --- | --- | --- |
| `canvasTop` | `#FFF6FB` | top of the screen background |
| `canvasMid` | `#FBF8FF` | middle of the screen background |
| `canvasBottom` | `#F2F7FF` | bottom of the screen background |
| `surface` | `#FFFFFF` | cards, sheets, bars |
| `surfaceMuted` | `#FDF7FC` | inputs, list rows, muted cards |
| `ink` | `#232338` | primary text, icons on pastel fills |
| `inkSoft` | `#5F6480` | secondary text, metadata |
| `inkFaint` | `#9BA0B8` | placeholders, disabled text |
| `hairline` | `#EFEAF6` | dividers, borders |
| `pink` | `#FF9EC4` | pink fill (buttons, bubbles, chips) |
| `pinkSoft` | `#FFD3E4` | secondary pink fill |
| `pinkMist` | `#FFF0F7` | pink tinted background |
| `pinkDeep` | `#E05C8C` | pink text and icons on light |
| `blue` | `#9CC2FF` | blue fill |
| `blueSoft` | `#D6E6FF` | secondary blue fill |
| `blueMist` | `#EFF5FF` | blue tinted background |
| `blueDeep` | `#4F7DE6` | blue text and icons on light |
| `lilac` / `lilacMist` / `lilacDeep` | `#C9B8F5` / `#F3EDFF` / `#7B5FD1` | questions, votes, following |
| `mint` / `mintMist` / `mintDeep` | `#A9E5C8` / `#EAFBF2` / `#2F9A6B` | positive: like, follow, success |
| `peach` / `peachMist` / `peachDeep` | `#FFD1B3` / `#FFF3EA` / `#D97B45` | warnings, neutral reactions |
| `lemon` / `lemonMist` / `lemonDeep` | `#FFE9A6` / `#FFFBEA` / `#B08A22` | badges |
| `error` | `#E8517A` | errors only |

Rules:

- Fills are pastel, so text on them is `ink` (never white). Text on the
  background or on `surface` uses `ink`/`inkSoft`, and a colored label uses the
  `*Deep` tone of its family.
- Pink and blue carry the app; keep them balanced, roughly one warm and one cool
  accent per screen. Lilac, mint, peach and lemon only as small accents.
- Screens sit on the canvas gradient. A `Scaffold`/screen sets a transparent
  container so the gradient shows; only bars, sheets and cards are opaque.
- Android keeps the legacy `ElekColors` names (`Green`, `Gray`, ...) as aliases
  of pastel tones so untouched call sites still build. New code uses the named
  tokens.

## Gradients

| Token | Stops |
| --- | --- |
| `brand` | `pink` → `lilac` → `blue` (top-left to bottom-right) |
| `warm` | `#FFB3CE` → `#FFD9C2` (pink to peach) |
| `cool` | `#9CC2FF` → `#B7A6F5` (blue to lilac) |
| `canvas` | `canvasTop` → `canvasMid` → `canvasBottom`, vertical |

Use `brand` for the splash mark, the vote action, the avatar ring and the
selected tab highlight. No other gradient.

## Shape, spacing, type

- Radii: card `20`, button `18`, chip/avatar `999`, sheet `28`, bar `24`.
- Spacing steps: `4, 8, 12, 16, 24, 32`; screen padding `16`.
- Raised elements keep the app's hard offset shadow: `y = 4` on cards and
  `y = 2` on buttons, in the fill color darkened, never grey.
- Titles and buttons use the hand font (`HelvetiHand`, Android
  `app.elek.elek.ui.theme.HelvetiHand`). Body text uses the system font. Small
  metadata may use the monospaced face as before.

## Components (same names both platforms)

| Purpose | Android | iOS |
| --- | --- | --- |
| Canvas background | `Modifier.elekCanvas()` | `.elekCanvas()` |
| Screen title block | `ElekScreenHeader` | `ElekScreenHeader` |
| Card | `RaisedBox` / `PastelCard` | `RaisedBox` / `PastelCard` |
| Button | `RaisedButton` | `RaisedButton` |
| Chip | `PastelPill` | `PastelPill` |
| Top bar | `ElekTopBar` | `.navigationTitle` + toolbar background |
| Tab bar | `PastelNavigationBar` | `TabView` + `UITabBarAppearance` |
| Empty/loading/error | `EmptyView`, `LoadingView`, `ErrorView` | `EmptyView`, `ProgressView`, `ErrorView` |

## Navigation

Five tabs in this order on both platforms, keyed by `HomeTab` (Android
`data/NavigationState.kt`, iOS `Main/NavigationState.swift`), never by a raw
index:

| # | `HomeTab` | Label | Icon | Screen |
| --- | --- | --- | --- | --- |
| 0 | `FEED` | olaylar | list | `FeedScreen` |
| 1 | `QUESTION` | soru | question mark | `QuestionScreen(embeddedInTab = true)` |
| 2 | `CHAT` | fiskos | chat bubbles | `ChatScreen` |
| 3 | `PEOPLE` | onlar | people | `PeopleScreen` / `PeopleView` |
| 4 | `ACCOUNT` | ben | person | `AccountScreen` |

The vote action is a pastel gradient action button floating above the tab bar,
bottom trailing, on every tab; it opens the vote sheet and then switches to
`QUESTION`. Push screens keep the existing back stack; sheets and dialogs stay
inside their screens.
