import type { WeatherContext } from "../types/environment.types.js";
import { logger } from "../utils/logger.js";

// MVP: Simple stub that returns unavailable weather
// Can be expanded to use OpenWeatherMap API or similar
export class WeatherFetcher {
	private apiKey?: string;
	private location?: string;

	constructor(apiKey?: string, location?: string) {
		this.apiKey = apiKey;
		this.location = location;
	}

	async fetch(): Promise<WeatherContext> {
		// MVP: Return unavailable weather
		// TODO: Implement actual weather fetching with OpenWeatherMap
		if (!this.apiKey) {
			logger.debug("Weather API key not configured, returning unavailable");
			return {
				available: false,
			};
		}

		// Placeholder for actual implementation
		return {
			available: false,
		};
	}
}

// Factory function for common locations
export function createWeatherFetcher(
	apiKey?: string,
	location?: string,
): WeatherFetcher {
	return new WeatherFetcher(apiKey, location);
}
