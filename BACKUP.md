# Backup: the live lilies.cyou site, before the museum rebuild

Captured on 2026-12-23 from https://lilies.cyou (production).

Files here are exactly what Cloudflare Pages serves at the domain root:

| File | Bytes | Note |
|---|---|---|
| `index.html` | 15917 | the whole page: inline CSS + one inline script, no build step |
| `lily-540.mp4` | 1989949 | background video |
| `poster540.jpg` | 87743 | video poster |
| `venota-serif.ttf` | 112456 | self-hosted serif font |

The page makes no third-party requests and has no `robots.txt` (Pages returns
`index.html` for unknown paths).

## How this is deployed

Cloudflare Pages project `lilies` (account `Tarekfathey.eg@gmail.com's Account`),
**Direct Upload**, not connected to a Git repository. `lilies.cyou` and
`www.lilies.cyou` are CNAMEs to `lilies-ef8.pages.dev`. There is no build step:
the folder is uploaded as static files.

## How to restore

```bash
git checkout backup-before-museum
npx wrangler pages deploy . --project-name lilies --branch main
```

Tag `backup-before-museum` points at the commit holding this state.
