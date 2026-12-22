#!/usr/bin/env node
// test-release-handover.mjs — proves the series handover of release-next.mjs without touching the real
// posts. It copies the script, the vocabulary and the queues into a scratch site, fakes the posts folder in
// each state that matters, and runs `release-next.mjs --dry-run` there. Run by `npm run check`.

import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SITE = join(import.meta.dirname, "..");
const vocabulary = JSON.parse(readFileSync(join(SITE, "content", "vocabulary.json"), "utf8"));
const [first, second] = Object.entries(vocabulary.series).filter(([key]) => !key.startsWith("$"));
const queueFiles = (series) =>
	readdirSync(join(SITE, "content", series[1].queue)).filter((file) => file.endsWith(".md")).sort();

const root = mkdtempSync(join(tmpdir(), "release-handover-"));
const scratch = join(root, "site");
for (const dir of ["scripts", "content"]) cpSync(join(SITE, dir), join(scratch, dir), { recursive: true });
const posts = join(scratch, "src", "content", "posts");

const run = () => {
	const result = spawnSync(process.execPath, [join(scratch, "scripts", "release-next.mjs"), "--dry-run"], {
		encoding: "utf8",
	});
	return { code: result.status, out: `${result.stdout}${result.stderr}`.trim() };
};
const reset = () => {
	rmSync(posts, { recursive: true, force: true });
	mkdirSync(posts, { recursive: true });
};
// A released post, as far as the script can tell, is a folder with an index.md. `date` decides "today".
const release = (slug, date = "2020-01-01T12:00:00.000Z") => {
	mkdirSync(join(posts, slug), { recursive: true });
	writeFileSync(join(posts, slug, "index.md"), `---\ntitle: "stub"\ndate: ${date}\n---\n\nstub\n`);
};
const releaseAll = (series, upTo = Infinity) => queueFiles(series).slice(0, upTo).forEach((file) => release(file.slice(0, -3)));

const failures = [];
const expect = (label, want) => {
	const got = run();
	const ok = got.code === want.code && got.out.includes(want.text);
	console.log(`${ok ? "✓" : "✗"} ${label}: exit ${got.code}, ${got.out}`);
	if (!ok) failures.push(`${label}: wanted exit ${want.code} with "${want.text}"`);
};

const firstFiles = queueFiles(first);
const secondFiles = queueFiles(second);
const nth = (files, n) => files[n - 1].slice(0, -3);

reset();
expect("nothing released: the first series starts", { code: 0, text: `would release ${nth(firstFiles, 1)} ` });

reset();
releaseAll(first, 40);
expect("first series mid-way: it keeps going", { code: 0, text: `would release ${nth(firstFiles, 41)} ` });

reset();
releaseAll(first, firstFiles.length - 1);
expect("first series on its last name: still the first series", { code: 0, text: `would release ${nth(firstFiles, firstFiles.length)} ` });

reset();
releaseAll(first);
expect("first series exhausted: the second series starts at name 1", { code: 0, text: `would release ${nth(secondFiles, 1)} ` });

reset();
releaseAll(first);
releaseAll(second, 17);
expect("second series mid-way: it continues in order", { code: 0, text: `would release ${nth(secondFiles, 18)} ` });

reset();
releaseAll(first);
releaseAll(second);
expect("both exhausted: nothing to release", { code: 0, text: "nothing left to release" });

// A gap in the first series must not let the second series jump the queue.
reset();
releaseAll(first, 10);
release(nth(firstFiles, 12));
expect("a hole in the first series is filled before the second starts", { code: 0, text: `would release ${nth(firstFiles, 11)} ` });

// Same-day guard: a post dated today (Kolkata) blocks every series, including the handover day.
const noon = `${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())}T12:00:00.000Z`;
reset();
releaseAll(first, firstFiles.length - 1);
release(nth(firstFiles, firstFiles.length), noon);
expect("same-day guard on the day the first series ends", { code: 2, text: "already released" });

reset();
releaseAll(first);
expect("handover day itself releases the second series, the guard has nothing to block", { code: 0, text: `would release ${nth(secondFiles, 1)} ` });
release(nth(secondFiles, 1), noon);
expect("then a second run the same day is refused", { code: 2, text: "already released" });

// A real (not dry) handover release writes the Batuka post format: poem, the Meaning line, one attribution link.
reset();
releaseAll(first);
const real = spawnSync(process.execPath, [join(scratch, "scripts", "release-next.mjs")], { encoding: "utf8" });
const written = join(posts, nth(secondFiles, 1), "index.md");
if (real.status !== 0 || !existsSync(written) || !existsSync(join(posts, nth(secondFiles, 1), "cover.jpg"))) {
	failures.push(`real release of ${nth(secondFiles, 1)} failed: ${real.stdout}${real.stderr}`);
} else {
	const text = readFileSync(written, "utf8");
	const body = text.slice(text.indexOf("\n---", 3) + 4).trim();
	const links = body.match(/\]\(https?:[^)]*\)/g) ?? [];
	const ok =
		/^title: "Batuka Bhairava, Name 1: /m.test(text) &&
		/^deity: \[bhairava\]$/m.test(text) &&
		/^form: poem$/m.test(text) &&
		/\n\*Meaning: [^\n]+\*\n\n\*Name and meaning from the \[Batuka Bhairava 108 names\]\(https:\/\/jaikhyapaparampara\.com\/\)\.\*$/.test(body) &&
		links.length === 1;
	console.log(`${ok ? "✓" : "✗"} real release writes poem, Meaning line and one attribution link`);
	if (!ok) failures.push(`unexpected Batuka post body:\n${text}`);
}

// Dry-run writes nothing.
reset();
releaseAll(first);
run();
if (existsSync(join(posts, nth(secondFiles, 1)))) failures.push("dry-run wrote a post folder");

rmSync(root, { recursive: true, force: true });
if (failures.length) {
	console.error(`✗ release handover — ${failures.length} problem${failures.length === 1 ? "" : "s"}`);
	for (const failure of failures) console.error(`  ${failure}`);
	process.exit(1);
}
console.log("✓ release handover — the first series drains before the second starts; the same-day guard holds");
