import { getPosts, slugOf, type Post } from "./posts";

export const seriesName = "The 108 Names of Kalabhairava";
export const seriesTotal = 108;
export const seriesHub = "/poems/108-names/";
export const seriesFeed = "/feed/108-names.xml";

// Released poems carry the name's number in the folder slug; the queue is not a content collection.
const NUMBERED = /^kalabhairava-name-(\d{3})-/;

export type SeriesEntry = { number: number; post: Post };

export const seriesNumber = (post: Post) => {
	const match = NUMBERED.exec(slugOf(post));
	return match ? Number(match[1]) : null;
};

export const isSeriesPost = (post: Post) => seriesNumber(post) !== null;

// "Kalabhairava, Name 13: KalanemiGhne" -> "KalanemiGhne".
export const nameOf = (post: Post) => {
	const title = post.data.title;
	const colon = title.lastIndexOf(":");
	return (colon === -1 ? title : title.slice(colon + 1)).trim();
};

// Name order (1 → 108), not date order: the list is the namavali, not the archive.
export const getSeries = async () =>
	(await getPosts())
		.map((post): SeriesEntry | null => {
			const number = seriesNumber(post);
			return number === null ? null : { number, post };
		})
		.filter((entry): entry is SeriesEntry => entry !== null)
		.sort((a, b) => a.number - b.number);
