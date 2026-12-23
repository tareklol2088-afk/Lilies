# متحفنا (lilies.cyou)

A playable 3D gallery. She walks in, goes to him, he kneels with the flowers, they walk the hall
hand in hand, the door opens on the candle room, the question, then the letter.

## Run

```bash
npm ci
npm run dev        # missing photos show as numbered paper in dev only
npm run build      # type-check + dist/
```

`public/photos/` is git-ignored on purpose. **Copy the photos there before `npm run build`**, with the file
names listed in `src/content.config.ts` (`p01-native.webp`, `p01-1024.webp`, …). A missing photo leaves a bare wall.

## Where things are

| File | What |
|---|---|
| `src/content.config.ts` | every word, the photo order, captions, the letter, the password, the music. `lead: "her"` decides who the visitor plays |
| `src/main.ts` | loading, controls, captions, full-screen photo, quality scaling |
| `src/museum/museum-animations.js` | walking, bouquet scene, hand holding, camera, hall lights |
| `src/museum/museum-forever.js` | candle room, question screen, hearts, letter, and `Experience`, which runs the whole visit |
| `src/ui/` | overlays, photo viewer, plain page for browsers without WebGL |
| `public/models/` | hall, candle room, both characters |

## Deploy (Cloudflare Pages, direct upload)

```bash
npx wrangler pages deploy dist --project-name lilies --branch museum   # preview link
npx wrangler pages deploy dist --project-name lilies --branch main     # lilies.cyou
```

Before the museum: tag `backup-before-museum`, see `BACKUP.md`.
