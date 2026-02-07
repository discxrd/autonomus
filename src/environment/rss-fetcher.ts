import Parser from "rss-parser";
import type { RSSItem } from "../types/environment.types.js";
import { logger } from "../utils/logger.js";
import { withRetry } from "../utils/retry.js";

const parser = new Parser({
	timeout: 10000,
	headers: {
		"User-Agent": "AutonomousAgent/1.0",
	},
});

// Default RSS feeds for MVP
const DEFAULT_FEEDS = [
	{ url: "https://hnrss.org/frontpage", source: "HackerNews" },
	{
		url: "https://feeds.bbci.co.uk/news/technology/rss.xml",
		source: "BBC Tech",
	},
];

export interface FeedConfig {
	url: string;
	source: string;
}

export class RSSFetcher {
	private feeds: FeedConfig[];

	constructor(feeds?: FeedConfig[]) {
		this.feeds = feeds || DEFAULT_FEEDS;
	}

	async fetchAll(maxItemsPerFeed: number = 5): Promise<RSSItem[]> {
		const allItems: RSSItem[] = [];

		const results = await Promise.allSettled(
			this.feeds.map((feed) => this.fetchFeed(feed, maxItemsPerFeed)),
		);

		for (const result of results) {
			if (result.status === "fulfilled") {
				allItems.push(...result.value);
			}
		}

		logger.info(
			`Fetched ${allItems.length} RSS items from ${this.feeds.length} feeds`,
		);
		return allItems;
	}

	private async fetchFeed(
		feed: FeedConfig,
		maxItems: number,
	): Promise<RSSItem[]> {
		try {
			const result = await withRetry(async () => parser.parseURL(feed.url), {
				maxAttempts: 2,
				delayMs: 1000,
			});

			return result.items.slice(0, maxItems).map((item) => ({
				title: item.title || "Untitled",
				link: item.link,
				pubDate: item.pubDate,
				content: item.contentSnippet?.slice(0, 200),
				source: feed.source,
			}));
		} catch (error) {
			logger.warn(`Failed to fetch RSS from ${feed.source}: ${error}`);
			return [];
		}
	}

	addFeed(feed: FeedConfig): void {
		this.feeds.push(feed);
	}

	setFeeds(feeds: FeedConfig[]): void {
		this.feeds = feeds;
	}
}
