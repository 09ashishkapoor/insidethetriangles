import type { APIRoute } from "astro";
import { getSeriesDef } from "../../lib/series";
import { seriesFeedResponse } from "../../lib/seriesFeed";

export const GET: APIRoute = () =>
	seriesFeedResponse(
		getSeriesDef("batuka-bhairava"),
		"Batuka Bhairava, 108 names",
		"One poem for each of the 108 names of Batuka Bhairava, in the order the namavali gives them.",
	);
