# Avatars (Toon Head)

80 avatar pictures: **40 of men** (`avatar_m_01.svg` ... `avatar_m_40.svg`) and **40 of women** (`avatar_f_01.svg` ... `avatar_f_40.svg`), made with **DiceBear** (https://www.dicebear.com), style **Toon Head**, version 11.x.

## License and credit (REQUIRED)

The style is **“ToonHead” by Johan Melin** (https://www.figma.com/community/file/1589627891082866389), licensed **CC BY 4.0**
(https://creativecommons.org/licenses/by/4.0/). The license asks for a **credit**: the app shows it on the screen More
("Credits") and on the Avatar page of the design system. Do not remove it. The pictures were made by DiceBear (a remix: a fixed
skin color and the colors of the style); the license text is also inside every SVG file (`metadata`).

## What was kept (owner 2026-11-30)

- Fair light skin only (`skinColor=f1c3a5`, the lightest of the style), young faces only, no hijab or head covering.
- Clothes only in the blues of the brand (`clothesColor=003e80,0056b3,007bff,4da3ff,99caff`); the hair keeps natural colors (the style has no accessories).
- The set of men: hair spiky or sideComed with no hair behind the neck. The set of women: hair bun, or sideComed with long hair behind. The app picks the set from the gender of the person.
- No beard (`beardProbability=0`), no gray or white hair (the style has none in these colors), hair styles bun, spiky and sideComed only
  (the `undercut` style looks bald, so it was left out).
- Friendly faces only: mouth smile or laugh; eyebrows neutral, happy or raised.
- No background: the app draws a soft tint behind the picture (one of six, chosen from the seed).
- `seeds.txt` lists the seed of each file, so a picture can be made again.
- The app chooses the picture of a person from the id (the name when there is no id), see `KoraAvatar` and `koraAvatarOf`.
- To add more pictures: save them as `avatar_m_41.svg` / `avatar_f_41.svg` ... and raise `koraAvatarCount` in `lib/components/kora_small_parts.dart` (the same number for both sets).
