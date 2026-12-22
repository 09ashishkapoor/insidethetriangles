# Inside The Triangles — Astro 7

Direction 2 (The Yantra), static output, Cloudflare Workers static assets. Node 24 LTS target; the current
machine is on Node 26 and the build is tested there. One lockfile: this folder's `package-lock.json`.

The old Eleventy site in `../site-11ty/` is the rollback. Do not delete it until the Workers preview is
accepted.

## Commands

```bash
cd site
npm ci
npm run check          # astro check + body conventions (poems, stotrams, prose, no raw HTML)
npm run build           # cards (skips current) -> astro build -> URL/sitemap/feed check
npm run build:fast      # astro build only, for iterating on templates
npm run dev             # local dev server
npm run preview         # preview dist/
npm test                # URL parity, invalid post, smoke, a11y, links
npm run cards -- --force
npm run deploy          # npm run build && wrangler deploy
```

`npm run build` writes `dist/`: every page, `404.html`, `feed.xml`, `sitemap.xml`, `llms.txt`, `robots.txt`
and the opt-in `_headers`/`_redirects`; `wrangler deploy --dry-run` passes.
Every baseline URL in `../migration/url-parity.json` must stay exactly at its recorded path; new posts add
their own, and an approved removal is a rule in `public/_redirects`. The URL parity test is the gate for the
baseline set. Astro's Markdown
processor is Sätteri with `smartPunctuation: false`, because the archive contains both straight and curly
quotes and the text hash is exact.

## Content

One folder per post:

```
src/content/posts/<slug>/index.md
src/content/posts/<slug>/cover.jpg
```

The front matter is `title`, `date`, `form`, `deity`, `excerpt`, optional `image`/`imageAlt`; migrated entries
also carry `slug` (the frozen URL). New posts may omit `slug`; the folder name is the URL. `deity` is one key
or a list of at most two; `form` is one of the five vocabulary values. A site `update` may omit `deity`.

The archive shows every collection entry plus the named holding page for the image-only post.
`/articles/` shows all pieces; `/poems/` shows the `form: poem` pieces.

Bodies:

- `poem` — one line per line, blank line between stanzas.
- `stotram` — `## Verse N`, a `>` blockquote of IAST lines, a `**Translation.**`/`**Translation:**` paragraph,
  a `**Commentary.**`/`**Commentary …**` paragraph. Numbered 1..n without gaps. The renderer strips a trailing
  period from `Translation.`/`Commentary.` for text parity; colons and “Commentary and Intricacies:” stay.
- `short`/`long`/`update` — plain Markdown.

`src/content/vocabulary.json` is the only source of `deity` and `form`; the content schema derives its enums
from it. During the transition it is a byte-identical copy of `../site-11ty/content/vocabulary.json`, kept so
the Pages rollback still builds. Edit both until cutover, then delete the old tree and this is the only copy.

## Images and cards

Post covers are co-located and normalized to max 1600px JPEG. Astro emits WebP derivatives for the archive
thumbnails. `scripts/cards.mjs` draws the 1200×630 OG card for each post into `public/images/og/<slug>.jpg`;
that folder is generated and gitignored. It skips cards newer than the post/cover and is the only step that
launches a browser. `npm run build` runs it before Astro; `npm run build:fast` does not.

`node scripts/favicons.mjs` regenerates the icon set from `public/favicon.svg`.

## Daily release (the 108-name series)

Two series are queued, drained strictly in this order: the Kalabhairava 108 names (`content/queue/`), then the
Batuka Bhairava 108 names (`content/queue-batuka/`). Both are declared in `content/vocabulary.json` under
`series` (name, total, slug prefix, queue folder, hub, feed); the key order there is the release order.
`release-next.mjs` picks the lowest-numbered unreleased file of the first series that has any left, so
Kalabhairava runs untouched until name 108 is out and Batuka Bhairava starts on the next daily run, with no gap
and no double publish (the same-day guard below covers both series). `npm run check` runs
`scripts/test-release-handover.mjs`, which proves this in a scratch copy: mid-series, last name, handover,
a hole in the first series, both exhausted, and the same-day guard on the handover day. The Kalabhairava
details follow; the Batuka Bhairava differences are in [Batuka Bhairava queue](#batuka-bhairava-queue).

Queued poems live in `content/queue/<slug>.md`, one file per name, where `<slug>` is the sister site's
article slug (`kalabhairava-name-001-kala-bhairava-devaya.md` → `https://jaikhyapaparampara.com/articles/<slug>/`).
Astro does not collect that folder, so a queued file never publishes by itself. Each file is:

```markdown
---
title: "Kalabhairava, Name 1: KalaBhairavaDevaya"
name: "KalaBhairavaDevaya"
excerpt: "40–200 characters."
---
verse lines, at least four
```

`node scripts/release-next.mjs` takes the lowest-numbered queue file that has no post yet and writes
`src/content/posts/<slug>/index.md` with `date` = today in Asia/Kolkata, `form: poem`, `deity: [bhairava]`,
`image: ./cover.jpg`, `imageAlt` = the name, the queued body, and an italic attribution linking the source
article. It copies `content/release-cover.jpg` (800×1347 JPEG) into the folder — identical bytes in every post,
so git stores one blob — and prints one line. `--dry-run` prints what it would do and writes nothing.

It refuses to release twice on the same Kolkata day (exit 2; both today and an existing post's `date` are read
on the Asia/Kolkata calendar), fails on a malformed queue file or an occupied
destination (exit 1, naming the file and the problem), and exits 0 when the queue is empty or exhausted.

### Batuka Bhairava queue

`content/queue-batuka/batuka-bhairava-name-NNN-<ascii-slug>.md`, 108 files generated from the poems source (the
poem text is exactly the source's; trailing spaces are dropped). There is no per-name article on the sister
site, so the file has no article slug to link. Front matter adds one field, `meaning`:

```markdown
---
title: "Batuka Bhairava, Name 1: Bhairavāya"
name: "Bhairavāya"
excerpt: "40–200 characters (the poem on one line)."
meaning: "The one who is terrifying and who destroys fear."
---
verse lines, at least four
```

A released post is: the poem, then `*Meaning: <meaning>*`, then one attribution line linking
`https://jaikhyapaparampara.com/`. Everything else is the same as Kalabhairava: `form: poem`, `deity: [bhairava]`,
the shared cover, an OG card drawn by the workflow. The series has its own hub at `/poems/batuka-bhairava-names/`
("N of 108 published"), reading edition under `read/`, and feed `/feed/batuka-bhairava-names.xml`; the
Kalabhairava URLs are unchanged. Posts are matched to a series by slug prefix (`src/lib/series.ts`), so each gets
its own "Name N of 108" navigator. `validate-content.mjs` checks both queues (108 contiguous files, title shape,
excerpt length, poem length, `meaning` for Batuka, no em dashes in the Batuka queue).

**Automation:** `.github/workflows/publish-daily.yml` runs at 00:30 UTC (06:00 Asia/Kolkata) and on manual
dispatch. It also carries two backup ticks that day, 03:00 UTC (08:30 IST) and 06:30 UTC (12:00 IST), because
GitHub's scheduler can delay or silently drop a tick, and one tick a day would lose the day. All three ticks
land on the same Kolkata date: the first publishes, the others hit the same-day guard (exit 2) and do nothing.
No tick runs before 00:30 UTC, which would still be the previous Kolkata day. The workflow runs the script, draws
that post's OG card with `cards.mjs --only=<slug>`, commits both as `github-actions[bot]`, and pushes to `main`
only when a post was released. An empty queue or a second run in one day makes no commit. The push is the
publication: Cloudflare Pages rebuilds and Validation runs. The workflow needs only `contents: write` and uses
the default `GITHUB_TOKEN`.

GitHub's scheduler is not firing for this repository. On 2026-12-15 a temporary `*/5 * * * *` probe workflow on
`main` (PRs #15 and #16) produced zero runs across five ticks (03:20–03:40 UTC), and `publish-daily.yml` has never
had an `event=schedule` run. Until GitHub recovers, treat the three cron ticks as non-functional; they stay
harmless because the same-day guard turns any tick after publication into a green no-op.

**If a day publishes nothing:**

```bash
gh run list --workflow publish-daily.yml -R 09ashishkapoor/insidethetriangles --limit 5
gh run list -R 09ashishkapoor/insidethetriangles --limit 5
```

If there is no run for today, dispatch the workflow by hand:

```bash
gh workflow run publish-daily.yml -R 09ashishkapoor/insidethetriangles
gh run list --workflow publish-daily.yml -R 09ashishkapoor/insidethetriangles --limit 3
```

The dispatch releases today's lowest-numbered queued poem; the workflow's same-day guard makes an extra dispatch
a green no-op. If the run fails, inspect it with
`gh run view <run-id> -R 09ashishkapoor/insidethetriangles --log-failed`. If Actions cannot dispatch or keeps
failing, use the manual release commands above. If the run succeeded but the site did not update, check the
Cloudflare Pages deployment for `main`.

**Orca fallback (enabled):** The daily automation **"Publish the daily Kalabhairava poem (fallback)"** (id
`03efd29b-c55a-4398-a691-9ebdd6e48625`, bot `Blogbot`, enabled) was created on 2026-12-15 after the scheduler
probe. It runs daily at 06:15 Asia/Kolkata (00:45 UTC) in Blogbot's Home Chat on the local Orca host as
`Blogbot`, so its confirmation message appears there. Each run:

1. runs `gh workflow run publish-daily.yml -R 09ashishkapoor/insidethetriangles`,
2. watches the resulting `workflow_dispatch` run,
3. checks the head of `main` for a `publish:` commit, and
4. curls the new post.

The workflow's same-day guard keeps a second dispatch a green no-op, so the three cron ticks and the fallback
cannot double-publish. The automation only dispatches the workflow: GitHub Actions still runs `release-next.mjs`,
draws the card, and pushes the `publish:` commit to `main`, and the push triggers Cloudflare Pages and
Validation. On 2026-12-15 at 03:48 UTC the fallback was exercised by hand: run `49458009689` succeeded and
committed `ad0f63fb` ("publish: kalabhairava-name-002-kala-kalaya") as `github-actions[bot]`; the post returned
HTTP 200 about a minute after the run finished. If the automation misses a day, use the manual dispatch above.

**Publish the next one early, by hand:**

```bash
cd site
node scripts/release-next.mjs
node scripts/cards.mjs --only=<slug printed above>
git add src/content/posts/<slug> public/images/og/<slug>.jpg
git commit -m "publish: <slug>"
git push origin main
```

Or push the same two files on a branch and merge the PR; `main` is the trigger either way.

**Stop the series:** disable the workflow (Actions → Publish daily poem → Disable, or
`gh workflow disable publish-daily.yml`) and leave the queue in place. Already-released posts stay up. To stop
without touching Actions, move `content/queue/` out of the repo; the script then reports an empty queue and the
workflow commits nothing.

## Tests

- `tests/url-parity.spec.ts` — every baseline URL returns 200; titles/canonicals/h1s match; each post's
  `[data-post-body]` text hash matches `../migration/url-parity.json`.
- `tests/invalid-post.spec.ts` — an unknown deity fails the build, using a temporary post and a temporary
  output directory.
- `tests/smoke.spec.ts` — home, archives, poem, stotram, holding page, feed/sitemap/llms.
- `tests/a11y.spec.ts` — axe serious/critical = 0 on eight pages.
- `tests/links.spec.ts` — internal links resolve.

All Playwright tests pass locally. Playwright uses the installed Chrome channel, so `npx playwright install` is not
needed on this machine or on `windows-latest`. A Linux CI runner can switch to bundled `chromium` after
`npx playwright install chromium`.

## Cloudflare

**Live host: Cloudflare Pages**, project `insidethetriangles`, connected to GitHub `main`. The Pages build
configuration is:

| Setting | Value |
|---|---|
| Root directory | `site` |
| Build command | `npm ci && npm run build:ci` |
| Output directory | `dist` |
| Node version | `24` (`NODE_VERSION`) |

Every push to `main` builds and deploys production. Any other branch creates a Pages preview deployment;
`https://astro-7-preview.insidethetriangles.pages.dev` was the first Astro preview.

- **Manual production deploy:** `npm run deploy` — builds and uploads `dist/` directly to the Pages project.
  This is an escape hatch; Git pushes are the normal path.
- **Optional Workers path:** `npm run deploy:worker` deploys `wrangler.jsonc` as a `workers.dev` Worker with
  **no custom domain**. `npm run deploy:preview-worker` deploys the separate preview Worker
  `insidethetriangles-preview` (`https://insidethetriangles-preview.adyakaligeneral.workers.dev`).
- **Bundle check:** `npx wrangler deploy --dry-run`.

Rollback: roll back the Pages project to deployment `217acea0` (the last Eleventy production) or rebuild
`../site-11ty/`. Legacy URLs approved as redirects live in `public/_redirects`; every other URL is generated
by its content entry.

## Deferred

- The Devanagari verse text is not in the archive; the stotram renderer ships IAST-only with no empty
  Devanagari element. The author supplies the Devanagari.
- The Tandava cover is the watermarked “Tryst With Kaali – Praveen Radhakrishnan” image. It is the post cover
  and the OG card; it needs permission, a replacement, or removal before launch.
- `/posts/kali-is-krishna-is-kali/` is a named holding page for the image-only post. Replace it when the author
  supplies a body or approves an image-only form.
- Matangi, Skanda/Karthikeya and Parvati/Durga are mapped to `adya`/`kali`/`bhairava` by the approved table;
  expand the vocabulary if the author wants first-class keys.
- No deity hub pages yet. The top-bar deity links are home anchors; adding `/kali/` etc. is a separate decision.
