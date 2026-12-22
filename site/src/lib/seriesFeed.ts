import { newestFirst, postEntry, rss } from "./feed";
import { getSeries, type Series } from "./series";
import { site } from "./site";

// Every released poem of one series, newest first: a series feed is never capped.
export const seriesFeedResponse = async (series: Series, title: string, description: string) => {
	const entries = newestFirst((await getSeries(series)).map((entry) => postEntry(entry.post)));
	return new Response(
		rss({
			title: `${site.name} — ${title}`,
			link: new URL(series.hub, site.url).href,
			description: `${site.description}. ${description}`,
			entries,
		}),
		{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
	);
};
