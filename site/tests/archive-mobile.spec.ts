import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

// A piece without a cover renders a `.th-empty` placeholder in the thumbnail column. On a phone
// that column is gone, so the placeholder must go with it: while it stays displayed it takes the
// title's grid column, the title wraps under the reading time and the row grows past 120px.
test("an archive row without a cover keeps its title in the title column on a phone", async ({ page }) => {
	await page.goto("/");
	const rows = await page.evaluate(() =>
		[...document.querySelectorAll(".archive a")].map((row) => {
			const empty = row.querySelector<HTMLElement>(".th-empty");
			const title = row.querySelector<HTMLElement>(".ti");
			return {
				no: row.querySelector(".no")?.textContent?.trim() ?? "?",
				title: title?.textContent?.trim() ?? "",
				emptyDisplay: empty ? getComputedStyle(empty).display : null,
				titleWidth: title?.getBoundingClientRect().width ?? 0,
				height: row.getBoundingClientRect().height,
			};
		}),
	);

	expect(rows.length).toBeGreaterThan(0);
	// The row this guards against regressing is one without a cover; fail if the fixture lost it.
	expect(rows.filter((row) => row.emptyDisplay !== null).length).toBeGreaterThan(0);

	const failures = rows.flatMap((row) => {
		const problems: string[] = [];
		if (row.emptyDisplay !== null && row.emptyDisplay !== "none") {
			problems.push(`placeholder display: ${row.emptyDisplay}`);
		}
		if (row.titleWidth <= 200) problems.push(`title box: ${row.titleWidth.toFixed(2)}px`);
		if (row.height >= 80) problems.push(`row height: ${row.height.toFixed(2)}px`);
		return problems.length ? [`${row.no} ${row.title} — ${problems.join(", ")}`] : [];
	});
	expect(failures).toEqual([]);
});
