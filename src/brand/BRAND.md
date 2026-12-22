# How TARA looks and sounds

Technical AI safety is a serious craft, done by people who enjoy it. So the app looks like **a well-made instrument on a
bright ground**: something you want to pick up, built by someone who cared. Warm and confident. Never cute, never grim.

## The kit

| Part | Colour | Holds |
| --- | --- | --- |
| The ground | yellow `#FFC91F`, the house colour; coral, green, sky and lilac take turns | the space around an instrument |
| The case | warm white `#FBFAF6` | everything you touch or read |
| Controls and screens | black `#1B1A17` | knobs, buttons, dark displays, text |
| The red mark | `#FF5A36` | whatever moves, and where you are |

One red thing at a time: if two things on a screen are red, one of them is wrong. Buttons are black, with the ground's
colour for their words. Each act has a ground of its own (`--act`), used to place a reader. Values live in `tokens.css`,
light and dark. Never write a colour that has a token.

## Type, line and shape

- Schibsted Grotesk for every word, JetBrains Mono for code. Sentence case. Headlines are heavy and close-set. No third face.
- Cases have generous corners and a soft shadow in the ground's own colour. Buttons 12 to 14px. No outlines for decoration.
- A control looks like what it does: knobs turn, levers pull, shutters drop. It answers at once, with a small sound if sound is on.
- Move only what explains. `prefers-reduced-motion` always works, and so does the keyboard.
- The mark is one of our knobs. `app/main.js` has it; `tools/icons.js` makes the icons.

## Pictures

- **The map is the Earth by day**: real coastlines, real towns. Keep its credit (GeoNames, Natural Earth).
- **Lessons have no characters.** The object is the star, and the numbers on it are real.
- **Do not use generated photographs.** A made-up picture of a control room proves nothing.
- Older stories still have plain figures in them. They play on a dark screen in a white case until their lesson is built.

## Voice

- Talk like a good colleague: warm, dry, quick. Short sentences. Answer what the person just did.
- Start from what they can do. "You just trained a model." Never open on a danger, a failure or a doubt.
- Safety is the reason the work is worth doing. Say it once, plainly, as something good people make happen.
- State what a result shows and what it does not: "promising, and not yet a robust defence".
- Never "simply" or "obviously". Never tell a learner they are wrong; say what to look at.
- Never by colour alone. Text contrast 4.5:1 or better.

## Files

`tokens.css` values, `fonts.css` faces, `components.css` the `fu-*` parts (a prefix kept from an older look),
`app/instruments.css` the instruments. Schibsted Grotesk is under the SIL Open Font License, in `fonts/`.
