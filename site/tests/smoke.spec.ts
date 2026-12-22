import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

// The archive grows by one post per release; assert against content, not a frozen total.
const POSTS = join(process.cwd(), "src", "content", "posts");
const postDirs = readdirSync(POSTS, { withFileTypes: true })
	.filter(
		(entry) =>
			entry.isDirectory() &&
			!entry.name.startsWith("__") && // invalid-post.spec.ts creates __invalid__ while the suite runs
			existsSync(join(POSTS, entry.name, "index.md")),
	)
	.map((entry) => entry.name);
const posts = postDirs.length + 1; // plus the named holding page, src/pages/posts/kali-is-krishna-is-kali.astro
const poems = postDirs.filter((dir) => /^form:\s*poem\s*$/m.test(readFileSync(join(POSTS, dir, "index.md"), "utf8"))).length;
// Only released names are content entries; the rest still sit in the queue.
const seriesDirs = postDirs.filter((dir) => /^kalabhairava-name-\d{3}-/.test(dir)).sort();
const series = seriesDirs.length;
const batukaDirs = postDirs.filter((dir) => /^batuka-bhairava-name-\d{3}-/.test(dir)).sort();

test("home presents the yantra, the archive and the four gates", async ({ page }) => {
	await page.goto("/");
	expect(await page.title()).toBe("Inside The Triangles");
	await expect(page.locator("h1").first()).toHaveText("Inside The Triangles");
	await expect(page.locator(".stage .yantra svg")).toBeVisible();
	await expect(page.locator(".archive li")).toHaveCount(12);
	await expect(page.locator(".gate-grid .gate")).toHaveCount(4);
	await expect(page.locator(".bar nav.top a")).toHaveCount(7);
	await expect(page.locator("footer .jai")).toContainText("जय");
});

test("the archive pages carry all pieces and the poems page is poem-only", async ({ page }) => {
	await page.goto("/articles/");
	await expect(page.locator("h1").first()).toHaveText("All Posts");
	await expect(page.locator(".archive li")).toHaveCount(posts);

	await page.goto("/poems/");
	await expect(page.locator("h1").first()).toHaveText("Poems");
	await expect(page.locator(".archive li")).toHaveCount(poems);
});

test("a poem renders as stanzas, not Ghost HTML", async ({ page }) => {
	await page.goto("/posts/the-serpents-heart/");
	await expect(page.locator("h1").first()).toHaveText("The Serpent’s Heart");
	await expect(page.locator(".verse .stanza")).toHaveCount(7);
	const body = await page.locator("[data-post-body]").innerText();
	expect(body).not.toContain("##");
	expect(body).not.toContain("**");
	expect(body).toContain("The Serpent’s Heart");
});

test("a stotram renders nine verse sections, the strip and the margin", async ({ page }) => {
	await page.goto("/posts/shri-kali-tandava-stotram-translation-and-commentary/");
	await expect(page.locator("h1").first()).toContainText("Shri Kali Tandava Stotram");
	await expect(page.locator(".verse-strip a")).toHaveCount(11);
	await expect(page.locator(".vu")).toHaveCount(9);
	await expect(page.locator(".vu .iast").first()).toContainText("huṃhuṃkāre");
	await expect(page.locator(".margin ol li")).toHaveCount(11);
	const body = await page.locator("[data-post-body]").innerText();
	expect(body).not.toContain("##");
	expect(body).not.toContain("**");
});

test("the image-only post keeps its URL and an empty body", async ({ page }) => {
	await page.goto("/posts/kali-is-krishna-is-kali/");
	await expect(page.locator("h1").first()).toHaveText("Kali is Krishna is Kali");
	await expect(page.locator("[data-post-body]")).toBeEmpty();
	await expect(page.locator(".holding img")).toBeVisible();
});

test("feed, sitemap and llms.txt keep their contracts", async ({ request }) => {
	const feed = await request.get("/feed.xml");
	expect(feed.status()).toBe(200);
	expect((await feed.text()).match(/<item>/g)?.length).toBe(20);

	const sitemap = await request.get("/sitemap.xml");
	expect(sitemap.status()).toBe(200);
	expect((await sitemap.text()).match(/<loc>/g)?.length).toBe(6 + posts); // home, about, poems, articles and the two series hubs

	const llms = await request.get("/llms.txt");
	expect(llms.status()).toBe(200);
	const llmsText = await llms.text();
	expect(llmsText).toContain("Inside The Triangles");
	expect(llmsText).toContain("## Articles");
	expect(llmsText).toContain("## Series");
});

test("the 108-names hub lists every published name and links its feed", async ({ page, request }) => {
	await page.goto("/poems/108-names/");
	await expect(page.locator("h1").first()).toHaveText("The 108 Names of Kalabhairava");
	await expect(page.locator("[data-series-list] li")).toHaveCount(series);
	await expect(page.locator("[data-series-progress]")).toHaveText(`${series} of 108 published`);
	await expect(page.locator('a[href="/feed/108-names.xml"]').first()).toBeVisible();
	await expect(page.locator('a[href="/poems/108-names/read/"]')).toHaveText(
		"read the published names in one sitting",
	);

	const feed = await request.get("/feed/108-names.xml");
	expect(feed.status()).toBe(200);
	const xml = await feed.text();
	expect(xml).toContain("Inside The Triangles — Kalabhairava, 108 names");
	expect(xml.match(/<item>/g)?.length).toBe(series);
});

test("the Batuka Bhairava hub and feed list only released names, from zero", async ({ page, request }) => {
	await page.goto("/poems/batuka-bhairava-names/");
	await expect(page.locator("h1").first()).toHaveText("The 108 Names of Batuka Bhairava");
	await expect(page.locator("[data-series-list] li")).toHaveCount(batukaDirs.length);
	await expect(page.locator("[data-series-progress]")).toHaveText(`${batukaDirs.length} of 108 published`);
	await expect(page.locator('a[href="/feed/batuka-bhairava-names.xml"]').first()).toBeVisible();
	await expect(page.locator('a[href="/poems/batuka-bhairava-names/read/"]')).toHaveText(
		"read the published names in one sitting",
	);

	const feed = await request.get("/feed/batuka-bhairava-names.xml");
	expect(feed.status()).toBe(200);
	const xml = await feed.text();
	expect(xml).toContain("Inside The Triangles — Batuka Bhairava, 108 names");
	expect(xml.match(/<item>/g)?.length ?? 0).toBe(batukaDirs.length);

	const reader = await request.get("/poems/batuka-bhairava-names/read/");
	expect(reader.status()).toBe(200);
	const sitemap = await (await request.get("/sitemap.xml")).text();
	expect(sitemap).toContain("/poems/batuka-bhairava-names/");
});

test("the reading edition lists every published name in order, links each post and is noindex", async ({
	page,
	request,
}) => {
	await page.goto("/poems/108-names/read/");
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
	await expect(page.locator("[data-reader-intro]")).toContainText(`${series} of 108`);

	const entries = page.locator("[data-series-entry]");
	await expect(entries).toHaveCount(series);
	const links = entries.locator("h2 a");
	await expect(links).toHaveCount(series);
	const hrefs = await links.evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
	expect(hrefs).toEqual(seriesDirs.map((dir) => `/posts/${dir}/`));
	for (const href of hrefs) {
		const response = await request.get(href, { failOnStatusCode: false });
		expect(response.status(), href).toBe(200);
	}
	// Verse line breaks are preserved: each entry renders stanzas, not collapsed prose.
	if (series > 0) {
		await expect(entries.first().locator(".stanza")).not.toHaveCount(0);
		expect(await entries.first().locator(".stanza").first().innerHTML()).toContain("<br");
	}
});

test("a series poem shows the series navigator and a non-series page keeps next/prev", async ({ page }) => {
	await page.goto("/posts/kalabhairava-name-001-kala-bhairava-devaya/");
	const nav = page.locator("[data-series-nav]");
	await expect(nav).toHaveCount(1);
	await expect(nav).toContainText("Name 1 of 108");
	await expect(nav.locator('a[href="/poems/108-names/"]')).toBeVisible();
	await expect(page.locator(".next-prev")).toHaveCount(0);
	await expect(nav.locator(".series-prev")).toHaveCount(0);
	await expect(nav.locator('a[href=""]')).toHaveCount(0);

	if (series > 1) {
		const nextDir = seriesDirs[1];
		const nextNo = Number(/^kalabhairava-name-(\d{3})-/.exec(nextDir)?.[1]);
		const nextTitle =
			/^title:\s*"(.+)"\s*$/m.exec(readFileSync(join(POSTS, nextDir, "index.md"), "utf8"))?.[1] ?? "";
		const nextName = nextTitle.slice(nextTitle.lastIndexOf(":") + 1).trim();
		const next = nav.locator(".series-next");
		await expect(next).toHaveAttribute("href", `/posts/${nextDir}/`);
		await expect(next).toHaveAttribute("aria-label", `Name ${nextNo}, ${nextName}`);
		await expect(next).toHaveAccessibleName(`Name ${nextNo}, ${nextName}`);
	} else {
		await expect(nav.locator(".series-next")).toHaveCount(0);
	}

	await page.goto("/posts/the-serpents-heart/");
	await expect(page.locator("[data-series-nav]")).toHaveCount(0);
	await expect(page.locator(".next-prev")).toHaveCount(1);
	await expect(page.locator(".next-prev a").first()).toBeVisible();
});
