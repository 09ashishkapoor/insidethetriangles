import type { APIRoute } from "astro";
import { getSeriesDef } from "../../lib/series";
import { seriesFeedResponse } from "../../lib/seriesFeed";

export const GET: APIRoute = () =>
	seriesFeedResponse(
		getSeriesDef("kalabhairava"),
		"Kalabhairava, 108 names",
		"One poem for each of the 108 names of Kalabhairava, in the order the namavali gives them.",
	);
