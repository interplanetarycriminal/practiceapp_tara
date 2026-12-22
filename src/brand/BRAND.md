# How TARA looks and sounds

Technical AI safety is a serious discipline, done by professionals who also enjoy it. The look says that: a **technical
plate**, the kind an engineer pins above a bench. Friendly, never cute. Serious, never grim.

## Three grounds

| Ground | Holds | Colours |
| --- | --- | --- |
| Blueprint | pictures: the map, lessons, stories, charts | `#0b1f2b`, `#123041`, hairline grid |
| Drafting paper | words | `--paper` `#F0F3F4`, `--card` `#FAFBFB`, `--ink` `#12212B` |
| Safety orange | the one thing to do, or the one thing that moves | `--accent` `#C8430A` (buttons), `--signal` `#FF7A33` |

If two things on a screen are orange, one of them is wrong. Each act has a quiet colour of its own (`--ch-*`); use it to
place a reader, never to decorate. Values live in `tokens.css`, light and dark. Never write a colour that has a token.

## Type, line and shape

- IBM Plex Sans for everything, JetBrains Mono for code and arithmetic. Sentence case. No third face.
- Hairlines, corners of 4 to 6px, one soft shadow. No hard shadows, tape, torn edges, tilts, glows or gradients.
- Move only what explains. `prefers-reduced-motion` always works.
- The mark is a centre-of-mass target, as painted on crash-test rigs. `app/main.js` has it; `tools/icons.js` makes the icons.

## Pictures come from the world

- **The map is the Earth**: real coastlines, real towns lit by their real size. Keep its credit (GeoNames, Natural Earth).
- **A lesson opens on a real finding**, drawn plainly, with its source linked. Use the paper's numbers. A sketch says so.
- **Do not use generated photographs.** A made-up picture of a control room proves nothing.
- Friendly ideas stay. "One bad habit moves the whole desk" is a good way into emergent misalignment. Keep the idea and
  draw it like an adult. People in pictures are plain figures at adult proportions, with no faces and no costumes.

## Voice

- Say the thing by its name first, the friendly picture second.
- Say what it lets someone do. Never how frightened to be. One or two sentences on why it matters, then get to work.
- State what a result shows and what it does not: "promising, and not yet a robust defence".
- Never "simply" or "obviously". Never tell a learner they are wrong; say what to look at.
- Never by colour alone. Text contrast 4.5:1 or better.

## Files

`tokens.css` values, `fonts.css` faces, `components.css` the `fu-*` parts (a prefix kept from an older look). Plex Sans is
under the SIL Open Font License, in `fonts/`. The long films and the 3D models were made in an earlier look; they share
these colours, but many still use toy-like scenes. Redraw them as they are touched.
