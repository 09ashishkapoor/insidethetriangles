import type { APIRoute } from "astro";
import { holdingEntry, newestFirst, postEntry, rss } from "../lib/feed";
import { getPosts } from "../lib/posts";
import { site } from "../lib/site";

export const GET: APIRoute = async () => {
	const entries = newestFirst([...(await getPosts()).map(postEntry), holdingEntry]).slice(0, 20);

	return new Response(
		rss({ title: site.name, link: site.url, description: site.description, entries }),
		{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
	);
};
