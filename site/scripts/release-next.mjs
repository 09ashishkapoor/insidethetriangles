#!/usr/bin/env node
// release-next.mjs — move the next queued poem into src/content/posts.
//
// Each series has a queue directory under content/ (content/queue/ for Kalabhairava, content/queue-batuka/
// for Batuka Bhairava), one file per name. The series are drained strictly in vocabulary.json order: the
// next series starts on the first day the one before it has nothing left to release. Nothing here writes a
// poem: it checks the queued text in, adds the front matter the site requires, copies the shared cover, and
// stops. Run it once a day (publish-daily.yml) or by hand.
//
// Exit codes: 0 released or nothing left; 1 a bad queue file or an occupied destination; 2 refused
// because a poem was already released today (the automation treats that as a no-op).

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { parseFrontMatter, serializeFrontMatter } from "./lib/frontmatter.mjs";

const SITE = join(import.meta.dirname, "..");
const POSTS = join(SITE, "src", "content", "posts");
const COVER = join(SITE, "content", "release-cover.jpg");
const vocabulary = JSON.parse(readFileSync(join(SITE, "content", "vocabulary.json"), "utf8"));
// Release order is the key order of vocabulary.json "series".
const SERIES = Object.entries(vocabulary.series)
	.filter(([key]) => !key.startsWith("$"))
	.map(([key, series]) => ({
		...series,
		key,
		queue: join(SITE, "content", series.queue),
	}));
// The closing line of a post. Kalabhairava links the sister site's per-name article; Batuka Bhairava has no
// per-name article, so it shows the queued meaning and one link to the sister site's home.
const ATTRIBUTION = {
	kalabhairava: (slug) =>
		`*Name and meaning from the [Kalabhairava 108 names](https://jaikhyapaparampara.com/articles/${slug}/).*`,
	"batuka-bhairava": () =>
		"*Name and meaning from the [Batuka Bhairava 108 names](https://jaikhyapaparampara.com/).*",
};
// The Kolkata calendar date, so every tick in one UTC day maps to one release day.
const KOLKATA_DATE = new Intl.DateTimeFormat("en-CA", {
	timeZone: "Asia/Kolkata",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});
const kolkataDate = (value) => KOLKATA_DATE.format(value);
// UTC noon on the Kolkata calendar day, so the date the site prints is the day it went live.
const TODAY = kolkataDate(new Date());
const RELEASED_AT = `${TODAY}T12:00:00.000Z`;
const dryRun = process.argv.includes("--dry-run");

const fail = (message) => {
	console.error(`✗ release-next — ${message}`);
	process.exit(1);
};

const refuse = (message) => {
	console.error(`✗ release-next — ${message}`);
	process.exit(2);
};

const readQueue = (series) => {
	if (!existsSync(series.queue)) return [];
	return readdirSync(series.queue)
		.filter((file) => file.endsWith(".md"))
		.map((file) => {
			const numbered = file.match(/-name-(\d+)-/) ?? file.match(/(\d+)/);
			if (!numbered) fail(`${file}: the filename carries no release number`);
			if (!file.startsWith(series.slugPrefix)) {
				fail(`${series.queue}/${file}: the filename must start with ${series.slugPrefix}`);
			}
			return { file, number: Number(numbered[1]), slug: file.slice(0, -3) };
		})
		.sort((a, b) => a.number - b.number || a.file.localeCompare(b.file));
};

const releasedToday = () => {
	if (!existsSync(POSTS)) return null;
	for (const entry of readdirSync(POSTS, { withFileTypes: true })) {
		if (!entry.isDirectory()) continue;
		const file = join(POSTS, entry.name, "index.md");
		if (!existsSync(file)) continue;
		const { data } = parseFrontMatter(readFileSync(file, "utf8"), file);
		if (!data.date) continue;
		const date = new Date(data.date);
		if (Number.isNaN(date.getTime())) continue;
		if (kolkataDate(date) === TODAY) return entry.name;
	}
	return null;
};

const released = releasedToday();
if (released) {
	refuse(`already released ${released} today (${TODAY}); refusing to release twice in one day`);
}

// The first series with anything pending wins; later series wait their turn.
let queued = 0;
let series;
let pending = [];
for (const candidate of SERIES) {
	const queue = readQueue(candidate);
	queued += queue.length;
	const waiting = queue.filter((entry) => !existsSync(join(POSTS, entry.slug, "index.md")));
	if (waiting.length) {
		series = candidate;
		pending = waiting;
		break;
	}
}
if (!series) {
	console.log(
		queued
			? `release-next — nothing left to release (${queued} queue files, all released)`
			: "release-next — nothing left to release (the queue is empty)",
	);
	process.exit(0);
}

const item = pending[0];
const source = readFileSync(join(series.queue, item.file), "utf8");
const { data, body, errors } = parseFrontMatter(source, item.file);
if (errors.length) fail(`${item.file}: ${errors.join("; ")}`);

const title = typeof data.title === "string" ? data.title.trim() : "";
const name = typeof data.name === "string" ? data.name.trim() : "";
const excerpt = typeof data.excerpt === "string" ? data.excerpt.trim() : "";
if (!title) fail(`${item.file}: missing title`);
if (title.length < 4 || title.length > 90) {
	fail(`${item.file}: title must be 4–90 characters; found ${title.length}`);
}
if (!name) fail(`${item.file}: missing name`);
if (!excerpt) fail(`${item.file}: missing excerpt`);
if (excerpt.length < 40 || excerpt.length > 200) {
	fail(`${item.file}: excerpt must be 40–200 characters; found ${excerpt.length}`);
}

const meaning = typeof data.meaning === "string" ? data.meaning.trim() : "";
if (series.key === "batuka-bhairava" && !meaning) fail(`${item.file}: missing meaning`);

const verse = body.trim();
const lines = verse.split("\n").filter((line) => line.trim());
if (lines.length < 4) fail(`${item.file}: a poem needs at least 4 lines; found ${lines.length}`);

if (!existsSync(COVER)) fail(`missing cover art at ${COVER}`);

const destination = join(POSTS, item.slug);
if (existsSync(destination)) fail(`${item.slug}: destination folder already exists — refusing to overwrite it`);

const index = [
	serializeFrontMatter({
		title,
		date: RELEASED_AT,
		form: "poem",
		deity: ["bhairava"],
		excerpt,
		image: "./cover.jpg",
		imageAlt: name,
	}).trimEnd(),
	"",
	verse,
	"",
	...(meaning ? [`*Meaning: ${meaning}*`, ""] : []),
	ATTRIBUTION[series.key](item.slug),
	"",
].join("\n");

if (dryRun) {
	console.log(`release-next — would release ${item.slug} (name ${item.number}) from ${series.queue.split(/[\\/]/).pop()}/${item.file}`);
	process.exit(0);
}

mkdirSync(destination, { recursive: true });
writeFileSync(join(destination, "index.md"), index);
copyFileSync(COVER, join(destination, "cover.jpg"));
console.log(`release-next — released ${item.slug} (name ${item.number}) from ${series.queue.split(/[\\/]/).pop()}/${item.file}`);
