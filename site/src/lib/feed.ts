import { slugOf, type Post } from "./posts";
import { site } from "./site";

export const escapeXml = (value: string) =>
	value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");

export type FeedEntry = {
	title: string;
	link: string;
	date: Date;
	description: string;
};

export const postEntry = (post: Post): FeedEntry => ({
	title: post.data.title,
	link: new URL(`/posts/${slugOf(post)}/`, site.url).href,
	date: post.data.date,
	description: post.data.excerpt,
});

// The one existing image-only post is a holding page, not a collection entry, but it is still a piece
// in the archive and the feed. See migration/next-agent-brief.md §4.1.
export const holdingEntry: FeedEntry = {
	title: "Kali is Krishna is Kali",
	link: new URL("/posts/kali-is-krishna-is-kali/", site.url).href,
	date: new Date("2025-06-01T19:43:57.000Z"),
	description: "",
};

export const newestFirst = (entries: FeedEntry[]) =>
	entries.sort((a, b) => b.date.getTime() - a.date.getTime());

export const rss = ({
	title,
	link,
	description,
	entries,
}: {
	title: string;
	link: string;
	description: string;
	entries: FeedEntry[];
}) => {
	const items = entries
		.map(
			(entry) => `    <item>
      <title>${escapeXml(entry.title)}</title>
      <link>${entry.link}</link>
      <guid>${entry.link}</guid>
      <pubDate>${entry.date.toUTCString()}</pubDate>
      <description>${escapeXml(entry.description)}</description>
    </item>`,
		)
		.join("\n");

	return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${link}</link>
    <description>${escapeXml(description)}</description>
    <language>en-us</language>
${items}
  </channel>
</rss>`;
};
