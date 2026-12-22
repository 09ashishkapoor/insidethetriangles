#!/usr/bin/env node
// check-output.mjs — the URL contract, after astro build.
// Every baseline URL must exist as a file in dist/; the post count, sitemap count and feed count must
// match the frozen contract. Every absolute URL on the site's own domain is resolved inside dist/,
// because CI never fetches the live domain (see .lycheeignore). The text hashes are checked by
// tests/url-parity.spec.ts against a server.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SITE = join(import.meta.dirname, "..");
const DIST = join(SITE, "dist");
const baseline = JSON.parse(readFileSync(join(SITE, "..", "migration", "url-parity.json"), "utf8"));

const fileFor = (url) => {
	const clean = url.replace(/^\/+|\/+$/g, "");
	if (!clean) return join(DIST, "index.html");
	if (/\.[a-z0-9]+$/i.test(clean)) return join(DIST, clean);
	return join(DIST, clean, "index.html");
};

const missing = baseline.urls.map((row) => row.url).filter((url) => !existsSync(fileFor(url)));
if (missing.length) {
	console.error(`✗ ${missing.length} baseline URL${missing.length === 1 ? "" : "s"} missing from dist/`);
	for (const url of missing) console.error(`  ${url}`);
	process.exit(1);
}

const sitemap = readFileSync(join(DIST, "sitemap.xml"), "utf8");
const locs = [...sitemap.matchAll(/<loc>/g)].length;
const feed = readFileSync(join(DIST, "feed.xml"), "utf8");
const items = [...feed.matchAll(/<item>/g)].length;

const allPosts = readdirSync(join(DIST, "posts"), { withFileTypes: true })
	.filter((entry) => entry.isDirectory())
	.map((entry) => entry.name);
// Home, about, poems and articles, plus one hub per series (content/vocabulary.json).
const vocabulary = JSON.parse(readFileSync(join(SITE, "content", "vocabulary.json"), "utf8"));
const hubs = Object.keys(vocabulary.series).filter((key) => !key.startsWith("$")).length;
const expectedLocs = 4 + hubs + allPosts.length;
if (locs !== expectedLocs) {
	console.error(`✗ sitemap has ${locs} <loc>; expected ${expectedLocs} (${4 + hubs} pages + ${allPosts.length} posts)`);
	process.exit(1);
}
if (items !== 20) {
	console.error(`✗ feed has ${items} <item>; expected 20`);
	process.exit(1);
}

// The Pages build does not launch a browser; the OG cards are committed. Every collection post must
// have one in dist, and the holding page is the named exception.
const cardDirs = allPosts.filter((slug) => slug !== "kali-is-krishna-is-kali");
const missingCards = cardDirs.filter((slug) => !existsSync(join(DIST, "images", "og", `${slug}.jpg`)));
if (missingCards.length) {
	console.error(`✗ ${missingCards.length} post${missingCards.length === 1 ? "" : "s"} missing an OG card in dist/images/og`);
	for (const slug of missingCards) console.error(`  ${slug}`);
	process.exit(1);
}

// Self-domain URLs are excluded from lychee so CI never fetches the live site; they are verified here
// instead, against the build. Covers canonical, og:url, JSON-LD, feed, sitemap and in-body links.
const SELF_URL = /https?:\/\/(?:www\.)?insidethetriangles\.com(?![\w.-])[^\s"'<>)\]]*/gi;
const walk = (dir) =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		return entry.isDirectory() ? walk(path) : [path];
	});

const selfUrls = new Map();
for (const file of walk(DIST).filter((path) => /\.(?:html|xml|txt)$/i.test(path))) {
	for (const [url] of readFileSync(file, "utf8").matchAll(SELF_URL)) {
		const path = url.replace(/^https?:\/\/(?:www\.)?insidethetriangles\.com/i, "").split(/[?#]/)[0] || "/";
		selfUrls.set(url, path);
	}
}

const brokenSelfUrls = [...selfUrls].filter(([, path]) => !existsSync(fileFor(path)));
if (brokenSelfUrls.length) {
	console.error(`✗ ${brokenSelfUrls.length} self URL${brokenSelfUrls.length === 1 ? "" : "s"} with no file in dist/`);
	for (const [url] of brokenSelfUrls) console.error(`  ${url}`);
	process.exit(1);
}

console.log(
	`✓ output — ${baseline.urls.length} baseline URLs, ${allPosts.length} posts, ${locs} sitemap locs, ${items} feed items, ${cardDirs.length} OG cards, ${selfUrls.size} self URLs`,
);
