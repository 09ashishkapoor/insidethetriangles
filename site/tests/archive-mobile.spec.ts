import { expect, test, type Page } from "@playwright/test";

type ArchiveRow = {
	no: string;
	title: string;
	emptyDisplay: string | null;
	titleWidth: number;
	titleLines: number;
	height: number;
};

const readArchive = (page: Page) =>
	page.evaluate(() =>
		[...document.querySelectorAll(".archive a")].map((row) => {
			const empty = row.querySelector<HTMLElement>(".th-empty");
			const title = row.querySelector<HTMLElement>(".ti");
			const titleHeight = title?.getBoundingClientRect().height ?? 0;
			const lineHeight = title ? parseFloat(getComputedStyle(title).lineHeight) : 0;
			return {
				no: row.querySelector(".no")?.textContent?.trim() ?? "?",
				title: title?.textContent?.trim() ?? "",
				emptyDisplay: empty ? getComputedStyle(empty).display : null,
				titleWidth: title?.getBoundingClientRect().width ?? 0,
				titleLines: lineHeight ? Math.round(titleHeight / lineHeight) : 0,
				height: row.getBoundingClientRect().height,
			};
		}),
	);

// A piece without a cover renders a `.th-empty` placeholder in the thumbnail column. On a phone
// that column is gone, so the placeholder must go with it: while it stays displayed it takes the
// title's grid column, the title wraps under the reading time and the row grows past 120px.
const expectPhoneArchiveRows = (rows: ArchiveRow[]) => {
	expect(rows.length).toBeGreaterThan(0);
	// The row this guards against regressing is one without a cover; fail if the fixture lost it.
	expect(rows.filter((row) => row.emptyDisplay !== null).length).toBeGreaterThan(0);

	const failures = rows.flatMap((row) => {
		const problems: string[] = [];
		if (row.emptyDisplay !== null && row.emptyDisplay !== "none") {
			problems.push(`placeholder display: ${row.emptyDisplay}`);
		}
		if (row.titleWidth <= 200) problems.push(`title box: ${row.titleWidth.toFixed(2)}px`);
		if (row.titleLines > 2) problems.push(`title lines: ${row.titleLines}`);
		if (row.height >= 80) problems.push(`row height: ${row.height.toFixed(2)}px`);
		return problems.length ? [`${row.no} ${row.title} — ${problems.join(", ")}`] : [];
	});
	expect(failures).toEqual([]);
};

test.describe("at 390x844", () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test("an archive row without a cover keeps its title in the title column on a phone", async ({ page }) => {
		await page.goto("/");
		expectPhoneArchiveRows(await readArchive(page));

		const [scrollWidth, innerWidth] = await page.evaluate(() => [
			document.documentElement.scrollWidth,
			window.innerWidth,
		]);
		expect(scrollWidth).toBe(innerWidth);
	});

	test("the wrapped sticky header stays under 130px", async ({ page }) => {
		await page.goto("/");
		const height = await page.evaluate(() => document.querySelector(".bar")!.getBoundingClientRect().height);
		expect(height).toBeLessThan(130);
	});
});

test.describe("at 320x800", () => {
	test.use({ viewport: { width: 320, height: 800 } });

	test("an archive row without a cover keeps its title in the title column on the narrowest phone", async ({
		page,
	}) => {
		await page.goto("/");
		expectPhoneArchiveRows(await readArchive(page));

		const [scrollWidth, innerWidth] = await page.evaluate(() => [
			document.documentElement.scrollWidth,
			window.innerWidth,
		]);
		expect(scrollWidth).toBe(innerWidth);
	});
});
