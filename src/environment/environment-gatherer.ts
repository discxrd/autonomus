import type { EnvironmentContext } from "../types/environment.types.js";
import { RSSFetcher, type FeedConfig } from "./rss-fetcher.js";
import { WeatherFetcher } from "./weather-fetcher.js";
import { getTimeContext } from "./time-provider.js";
import { logger } from "../utils/logger.js";

export interface EnvironmentGathererOptions {
	rssFeeds?: FeedConfig[];
	weatherApiKey?: string;
	weatherLocation?: string;
	maxRSSItemsPerFeed?: number;
}

export class EnvironmentGatherer {
	private rssFetcher: RSSFetcher;
	private weatherFetcher: WeatherFetcher;
	private maxRSSItems: number;

	constructor(options: EnvironmentGathererOptions = {}) {
		this.rssFetcher = new RSSFetcher(options.rssFeeds);
		this.weatherFetcher = new WeatherFetcher(
			options.weatherApiKey,
			options.weatherLocation,
		);
		this.maxRSSItems = options.maxRSSItemsPerFeed || 5;
	}

	async gather(): Promise<EnvironmentContext> {
		logger.info("Gathering environment context...");

		const [news, weather] = await Promise.all([
			this.rssFetcher.fetchAll(this.maxRSSItems),
			this.weatherFetcher.fetch(),
		]);

		const time = getTimeContext();

		const context: EnvironmentContext = {
			time,
			weather,
			news,
			gatheredAt: new Date().toISOString(),
		};

		logger.info(
			`Environment gathered: ${news.length} news items, time: ${time.timeOfDay}`,
		);
		return context;
	}

	// Allow dynamic feed configuration
	setRSSFeeds(feeds: FeedConfig[]): void {
		this.rssFetcher.setFeeds(feeds);
	}

	addRSSFeed(feed: FeedConfig): void {
		this.rssFetcher.addFeed(feed);
	}
}
