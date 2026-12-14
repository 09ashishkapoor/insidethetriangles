import type { APIRoute } from "astro";
import { newestFirst, postEntry, rss } from "../../lib/feed";
import { getSeries, seriesHub } from "../../lib/series";
import { site } from "../../lib/site";

export const GET: APIRoute = async () => {
	const series = await getSeries();
	// Every released poem, newest first: the series is the one feed that is never capped.
	const entries = newestFirst(series.map((entry) => postEntry(entry.post)));

	return new Response(
		rss({
			title: `${site.name} — Kalabhairava, 108 names`,
			link: new URL(seriesHub, site.url).href,
			description: `${site.description}. One poem for each of the 108 names of Kalabhairava, in the order the namavali gives them.`,
			entries,
		}),
		{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
	);
};
