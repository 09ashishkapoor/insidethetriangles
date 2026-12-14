import { expect, test, type Page } from "@playwright/test";

type ArchiveRow = {
	no: string;
	title: string;
	emptyDisplay: string | null;
	titleWidth: number;
	titleClientHeight: number;
	titleScrollHeight: number;
	height: number;
};

const readArchive = (page: Page) =>
	page.evaluate(() =>
		[...document.querySelectorAll(".archive a")].map((row) => {
			const empty = row.querySelector<HTMLElement>(".th-empty");
			const title = row.querySelector<HTMLElement>(".ti");
			return {
				no: row.querySelector(".no")?.textContent?.trim() ?? "?",
				title: title?.textContent?.trim() ?? "",
				emptyDisplay: empty ? getComputedStyle(empty).display : null,
				titleWidth: title?.getBoundingClientRect().width ?? 0,
				titleClientHeight: title?.clientHeight ?? 0,
				titleScrollHeight: title?.scrollHeight ?? 0,
				height: row.getBoundingClientRect().height,
			};
		}),
	);

// A piece without a cover renders a `.th-empty` placeholder in the thumbnail column. On a phone
// that column is gone, so the placeholder must go with it: while it stays displayed it takes the
// title's grid column, the title wraps under the reading time and the row grows past 120px.
const expectPhoneArchiveRows = (rows: ArchiveRow[], minTitleWidth: number, maxRowHeight: number) => {
	expect(rows.length).toBeGreaterThan(0);
	// The row this guards against regressing is one without a cover; fail if the fixture lost it.
	expect(rows.filter((row) => row.emptyDisplay !== null).length).toBeGreaterThan(0);

	const failures = rows.flatMap((row) => {
		const problems: string[] = [];
		if (row.emptyDisplay !== null && row.emptyDisplay !== "none") {
			problems.push(`placeholder display: ${row.emptyDisplay}`);
		}
		if (row.titleWidth <= minTitleWidth) problems.push(`title box: ${row.titleWidth.toFixed(2)}px`);
		if (row.titleScrollHeight > row.titleClientHeight + 1) {
			problems.push(`title clipped: scroll ${row.titleScrollHeight} > client ${row.titleClientHeight}`);
		}
		if (row.height >= maxRowHeight) problems.push(`row height: ${row.height.toFixed(2)}px`);
		return problems.length ? [`${row.no} ${row.title} — ${problems.join(", ")}`] : [];
	});
	expect(failures).toEqual([]);
};

test.describe("at 390x844", () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test("an archive row without a cover keeps its title in the title column on a phone", async ({ page }) => {
		// The full archive still has the no-cover row the fixture guard below looks for.
		await page.goto("/articles/");
		expectPhoneArchiveRows(await readArchive(page), 200, 80);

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
		await page.goto("/articles/");
		expectPhoneArchiveRows(await readArchive(page), 230, 100);

		const [scrollWidth, innerWidth] = await page.evaluate(() => [
			document.documentElement.scrollWidth,
			window.innerWidth,
		]);
		expect(scrollWidth).toBe(innerWidth);
	});
});
