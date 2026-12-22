#!/usr/bin/env node
// validate-content.mjs — the body half of the door. Astro's content schema already fails the build on a
// bad title/date/form/deity/excerpt; this checks the conventions the schema cannot see.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseFrontMatter } from "./lib/frontmatter.mjs";
import { wordCount } from "./lib/text.mjs";

const SITE = join(import.meta.dirname, "..");
const vocabulary = JSON.parse(readFileSync(join(SITE, "content", "vocabulary.json"), "utf8"));
const { excerptMin, excerptMax, titleMin, titleMax, poemLinesMin } = vocabulary.limits;
const POSTS = join(SITE, "src", "content", "posts");
const HTML = /<\/?(p|div|span|br|img|h[1-6]|ul|ol|li|table|thead|tbody|tr|td|th|section|article|figure|figcaption|iframe|script|style|hr)\b[^>]*>/i;

const files = readdirSync(POSTS, { withFileTypes: true })
	.filter((entry) => entry.isDirectory())
	.map((entry) => join(POSTS, entry.name, "index.md"))
	.filter((file) => existsSync(file));

const source = (dir, file) => readFileSync(join(dir, file), "utf8");
const errors = [];
for (const file of files) {
	const { data, body, errors: fmErrors } = parseFrontMatter(readFileSync(file, "utf8"), file);
	const slug = data.slug ?? file.split(/[\\/]/).at(-2);
	for (const error of fmErrors) errors.push(`${slug}: ${error}`);

	const html = body.match(HTML);
	if (html) errors.push(`${slug}: raw HTML (${html[0]}) — bodies are Markdown only`);

	if (data.form === "poem") {
		const lines = body
			.split(/\n{2,}/)
			.flatMap((stanza) => stanza.split("\n").filter((line) => line.trim()));
		if (lines.length < 4) errors.push(`${slug}: a poem needs at least 4 lines; found ${lines.length}`);
	}

	if (data.form === "stotram") {
		const verses = [...body.matchAll(/^##\s+Verse\s+(\d+)\s*$/gm)];
		if (!verses.length) errors.push(`${slug}: a stotram needs '## Verse 1'`);
		verses.forEach((match, index) => {
			if (Number(match[1]) !== index + 1) errors.push(`${slug}: verse numbering gap at ${match[1]}`);
		});
		const blocks = body.split(/^##\s+Verse\s+\d+\s*$/gm).slice(1);
		blocks.forEach((block, index) => {
			if (!/^\s*>/m.test(block)) errors.push(`${slug}: verse ${index + 1} needs a > blockquote`);
			if (!/\*\*Translation[.:]?\*\*/i.test(block)) errors.push(`${slug}: verse ${index + 1} needs **Translation.**`);
			if (!/\*\*Commentary[^*]*\*\*/i.test(block)) errors.push(`${slug}: verse ${index + 1} needs **Commentary.**`);
		});
	}

	if (["short", "long"].includes(data.form) && wordCount(body) < 40) {
		errors.push(`${slug}: ${wordCount(body)} words — a ${data.form} needs at least 40`);
	}
}

// The release queues (content/queue*/): not content collections, so nothing else reads them until a post is
// released. A bad file would only be found on the morning it is due; find it now.
const queues = [];
for (const [key, series] of Object.entries(vocabulary.series)) {
	if (key.startsWith("$")) continue;
	const dir = join(SITE, "content", series.queue);
	const names = existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith(".md")).sort() : [];
	queues.push(`${series.queue}: ${names.length}`);
	const isBatuka = key === "batuka-bhairava";
	const label = (file) => `${series.queue}/${file}`;
	if (names.length !== series.total) errors.push(`${series.queue}: ${names.length} files; the series has ${series.total} names`);
	const seen = new Set();
	names.forEach((file, index) => {
		const match = new RegExp(`^${series.slugPrefix}(\\d{3})-[a-z0-9]+(?:-[a-z0-9]+)*\\.md$`).exec(file);
		if (!match) return errors.push(`${label(file)}: filename must be ${series.slugPrefix}NNN-<ascii-slug>.md`);
		const number = Number(match[1]);
		if (number !== index + 1) errors.push(`${label(file)}: expected number ${index + 1}, found ${number} (no gaps, no repeats)`);
		seen.add(number);
		const { data, body, errors: fmErrors } = parseFrontMatter(readFileSync(join(dir, file), "utf8"), file);
		for (const error of fmErrors) errors.push(`${label(file)}: ${error}`);
		const name = typeof data.name === "string" ? data.name.trim() : "";
		const title = typeof data.title === "string" ? data.title.trim() : "";
		const excerpt = typeof data.excerpt === "string" ? data.excerpt.trim() : "";
		if (!name) errors.push(`${label(file)}: missing name`);
		if (title.length < titleMin || title.length > titleMax) errors.push(`${label(file)}: title must be ${titleMin}–${titleMax} characters`);
		if (name && !title.endsWith(`Name ${number}: ${name}`)) errors.push(`${label(file)}: title must end with "Name ${number}: ${name}"`);
		if (excerpt.length < excerptMin || excerpt.length > excerptMax) {
			errors.push(`${label(file)}: excerpt must be ${excerptMin}–${excerptMax} characters; found ${excerpt.length}`);
		}
		if (isBatuka && !(typeof data.meaning === "string" && data.meaning.trim())) {
			errors.push(`${label(file)}: missing meaning`);
		}
		const lines = body.split("\n").filter((line) => line.trim());
		if (lines.length < poemLinesMin) errors.push(`${label(file)}: a poem needs at least ${poemLinesMin} lines; found ${lines.length}`);
		// Kalabhairava was queued before this rule and stays untouched; the Batuka queue must not use em dashes.
		if (isBatuka && /\u2014/.test(source(dir, file))) errors.push(`${label(file)}: contains an em dash`);
	});
}

if (errors.length) {
	console.error(`✗ content body check — ${errors.length} problem${errors.length === 1 ? "" : "s"}`);
	for (const error of errors) console.error(`  ${error}`);
	process.exit(1);
}
console.log(`✓ content body check — ${files.length} posts; queues ${queues.join(", ")}`);
