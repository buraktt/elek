# Design system

[← docs index](index.md)

Both clients render the same design. Change the tokens below in
`android/app/src/main/java/app/elek/elek/ui/theme/Theme.kt` and
`ios/elek/Common/DesignSystem.swift` together, with the same hex values; a
screen-only color is a bug. The design is light-only on purpose: the palette is
tuned for one appearance, so `ElekTheme` ignores the system dark setting and
Android declares `forceDarkAllowed=false`.

## The design in one paragraph

Flat, minimal, colorful and typography-first. One flat off-white canvas, white
rounded-rectangle cards with a hairline border, thin dividers, generous
whitespace and oversized sans-serif headings. **No gradients and no shadows:**
every fill is one solid color, and separation comes from borders and spacing.
Playful through color and type size, sophisticated through restraint. Readable
text always wins over decorative graphics, so there is exactly one ornament in
the app: the 28×3 colour rule under a screen title.

## Color

| Token | Hex | Use |
| --- | --- | --- |
| `canvas` | `#FCF7FB` | the flat screen background |
| `surface` | `#FFFFFF` | cards, sheets, bars |
| `surfaceMuted` | `#FDF7FC` | inputs, muted list rows |
| `ink` | `#232338` | primary text, icons on pastel fills |
| `inkSoft` | `#5F6480` | secondary text, metadata |
| `inkFaint` | `#9BA0B8` | placeholders, disabled text, section labels |
| `hairline` | `#EFEAF6` | the 1px dividers and card borders |
| `pink` | `#FF9EC4` | pink fill (buttons, bubbles, chips) |
| `pinkSoft` | `#FFD3E4` | secondary pink fill, selected tab |
| `pinkMist` | `#FFF0F7` | pink tinted card |
| `pinkDeep` | `#E05C8C` | pink text and icons on light |
| `blue` | `#9CC2FF` | blue fill |
| `blueSoft` | `#D6E6FF` | secondary blue fill |
| `blueMist` | `#EFF5FF` | blue tinted card |
| `blueDeep` | `#4F7DE6` | blue text and icons on light |
| `lilac` / `lilacMist` / `lilacDeep` | `#C9B8F5` / `#F3EDFF` / `#7B5FD1` | questions, votes, following |
| `mint` / `mintMist` / `mintDeep` | `#A9E5C8` / `#EAFBF2` / `#2F9A6B` | positive: like, follow, success |
| `peach` / `peachMist` / `peachDeep` | `#FFD1B3` / `#FFF3EA` / `#D97B45` | warnings, neutral reactions |
| `lemon` / `lemonMist` / `lemonDeep` | `#FFE9A6` / `#FFFBEA` / `#B08A22` | badges |
| `error` | `#E8517A` | errors only |

Rules:

- Fills are pastel, so text on them is `ink` (never white). Text on the canvas or
  on `surface` uses `ink`/`inkSoft`; a colored label uses the `*Deep` tone of its
  family, on the matching `*Mist` or `surface` background.
- Pink and blue carry the app; keep them balanced, roughly one warm and one cool
  accent per screen. Lilac, mint, peach and lemon only as small accents or a
  single tinted card.
- Flat only: no `Brush`/`LinearGradient`/`ElekGradient`, no `.shadow()`, no
  offset "raised" copies. A surface is `background(tone)` + `border(1dp,
  hairline)` + corner radius.
- Android keeps the legacy `ElekColors` names (`Green`, `Gray`, …) as aliases of
  pastel tones so untouched call sites still build. New code uses named tokens.

## Typography

Clean sans-serif everywhere: Android `FontFamily.SansSerif` through
`MaterialTheme.typography`, iOS `.system(size:weight:)` through `Font.elek*`.
The hand font is **retired** — `HelvetiHand`, `.elekHand` and monospaced body
text must not appear in a screen.

| Role | Android | iOS | Size / weight |
| --- | --- | --- | --- |
| Screen title | `displaySmall` | `.elekDisplay` | 40, bold, tracking −1 |
| Hero number | `displayMedium` | — | 48, bold |
| Section heading | `headlineMedium` | `.elekTitle` | 28–32, bold |
| Sheet heading | `headlineSmall` | `.elekHeadline` | 22, semibold |
| Card / row title | `titleMedium` | `.elekRowTitle` | 17, medium |
| Reading text | `bodyMedium` | `.elekBody` | 15 |
| Metadata | `bodySmall` | `.elekBodySmall` | 13 |
| Button label | `labelLarge` | `.elekButton` | 15–16, semibold |
| Section label | `labelSmall` | `.elekMonoSmall` | 11, semibold, tracking 1.2, uppercase |

Rules:

- One oversized title per screen, always at the top of the content. Tab roots
  draw `ElekScreenHeader` directly; pushed screens pass an **empty** title to the
  top bar (`.navigationTitle("")` on iOS) so the back arrow stays and the big
  title lives in the content. Never print the title twice.
- Use `SectionLabel`/`ElekScreenHeader(overline = …)` for groups, not for every
  row. Metadata is small and quiet; the title is loud.
- Line length: body text stays inside a card or a 16–20pt inset, never
  full-bleed.

## Shape and spacing

- Radii: card `20`, button `14`, chip `pill`, sheet `24`, bar `24`.
- Spacing steps: `4, 8, 12, 16, 28, 40`; screen inset `16`, card padding `16`,
  between cards/sections `28`.
- Dividers are 1px `hairline` lines inset by the card padding; a card with rows
  uses `PastelCard(padding = 0)` and `PastelDivider` between rows.
- Nothing floats on a shadow. Empty space is the separator.

## Components (same names both platforms)

| Purpose | Android | iOS |
| --- | --- | --- |
| Canvas background | `Modifier.elekCanvas()` | `.elekCanvas()` |
| Screen title block | `ElekScreenHeader` | `ElekScreenHeader` |
| Section label | `SectionLabel` | `SectionLabel` |
| Card | `PastelCard` / `RaisedBox` | `PastelCard` / `RaisedBox` |
| Button | `RaisedButton` | `RaisedButton` |
| Chip | `PastelPill` | `PastelPill` |
| Icon badge | `PastelIconBadge` | `PastelIconBadge` |
| Divider | `PastelDivider` | `Divider` with `ElekColor.hairline` |
| Top bar | `ElekTopBar` | `.navigationTitle("")` + toolbar |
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

The vote action is a flat pink pill floating above the tab bar, bottom trailing,
on every tab; it opens the vote sheet and then switches to `QUESTION`. Push
screens keep the existing back stack; sheets and dialogs stay inside their
screens.
