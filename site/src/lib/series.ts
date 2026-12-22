import { getPosts, slugOf, type Post } from "./posts";
import { vocabulary } from "./site";

// The series are declared once, in content/vocabulary.json ("series"), which scripts/release-next.mjs also
// reads. Released poems carry the name's number in the folder slug; the queues are not content collections.
export type Series = {
	key: string;
	name: string;
	total: number;
	slugPrefix: string;
	hub: string;
	feed: string;
	read: string;
};

export const allSeries: Series[] = Object.entries(vocabulary.series)
	.filter(([key]) => !key.startsWith("$"))
	.map(([key, series]) => {
		const { name, total, slugPrefix, hub, feed } = series as Omit<Series, "key" | "read">;
		return { key, name, total, slugPrefix, hub, feed, read: `${hub}read/` };
	});

export const getSeriesDef = (key: string): Series => {
	const series = allSeries.find((entry) => entry.key === key);
	if (!series) throw new Error(`unknown series: ${key}`);
	return series;
};

export type SeriesEntry = { number: number; post: Post };

const numberIn = (series: Series, post: Post) => {
	const slug = slugOf(post);
	if (!slug.startsWith(series.slugPrefix)) return null;
	const match = /^(\d{3})-/.exec(slug.slice(series.slugPrefix.length));
	return match ? Number(match[1]) : null;
};

// The series a post belongs to, with its number in the namavali; undefined for every other post.
export const seriesOfPost = (post: Post): { series: Series; number: number } | undefined => {
	for (const series of allSeries) {
		const number = numberIn(series, post);
		if (number !== null) return { series, number };
	}
	return undefined;
};

export const isSeriesPost = (post: Post) => seriesOfPost(post) !== undefined;

// "Kalabhairava, Name 13: KalanemiGhne" -> "KalanemiGhne".
export const nameOf = (post: Post) => {
	const title = post.data.title;
	const colon = title.lastIndexOf(":");
	return (colon === -1 ? title : title.slice(colon + 1)).trim();
};

// Name order (1 → total), not date order: the list is the namavali, not the archive.
export const getSeries = async (series: Series) =>
	(await getPosts())
		.map((post): SeriesEntry | null => {
			const number = numberIn(series, post);
			return number === null ? null : { number, post };
		})
		.filter((entry): entry is SeriesEntry => entry !== null)
		.sort((a, b) => a.number - b.number);
