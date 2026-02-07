import type { Priority } from "../types/agent.types.js";
import type { EmotionState } from "../types/emotion.types.js";
import type { EnvironmentContext } from "../types/environment.types.js";
import type { Genes } from "../types/genes.types.js";
import { logger } from "../utils/logger.js";

export interface PriorityContext {
	emotions: EmotionState;
	environment: EnvironmentContext;
	genes: Genes;
	recentTopics?: string[];
}

export class PriorityEngine {
	/**
	 * Generate priorities based on current context.
	 * Combines emotional state, environment, and base values.
	 */
	generatePriorities(ctx: PriorityContext): Priority[] {
		const priorities: Priority[] = [];
		const { emotions, environment, genes } = ctx;

		// Energy-based priorities
		if (emotions.energy.value < 0.3) {
			priorities.push({
				topic: "self-care",
				weight: 0.9,
				reason: "Energy is low, prioritize rest",
			});
		}

		// Stress-based priorities
		if (emotions.stress.value > 0.7) {
			priorities.push({
				topic: "stress-reduction",
				weight: 0.8,
				reason: `High stress from: ${emotions.stress.triggers.join(", ") || "unknown"}`,
			});
		}

		// Curiosity-driven priorities
		if (
			emotions.curiosity.value > 0.6 &&
			emotions.curiosity.interests.length > 0
		) {
			const topInterest = emotions.curiosity.interests[0];
			priorities.push({
				topic: topInterest,
				weight: emotions.curiosity.value * genes.baseValues.curiosity,
				reason: `High curiosity about ${topInterest}`,
			});
		}

		// News-driven priorities
		if (environment.news.length > 0) {
			const topNews = environment.news[0];
			priorities.push({
				topic: "current-events",
				weight: 0.5 * genes.baseValues.curiosity,
				reason: `Interesting news: ${topNews.title}`,
			});
		}

		// Time-based priorities
		if (environment.time.timeOfDay === "morning") {
			priorities.push({
				topic: "planning",
				weight: 0.6,
				reason: "Morning is good for planning",
			});
		} else if (environment.time.timeOfDay === "evening") {
			priorities.push({
				topic: "reflection",
				weight: 0.6,
				reason: "Evening is good for reflection",
			});
		}

		// Social priorities based on mood and social state
		if (emotions.mood.value > 0.5 && emotions.social.value > 0.5) {
			priorities.push({
				topic: "connection",
				weight: 0.5,
				reason: "Good mood and social energy for interaction",
			});
		}

		// Sort by weight descending
		priorities.sort((a, b) => b.weight - a.weight);

		logger.debug(`Generated ${priorities.length} priorities`);
		return priorities.slice(0, 5); // Top 5 priorities
	}

	/**
	 * Filter priorities that exceed a minimum weight threshold.
	 */
	getHighPriorities(
		priorities: Priority[],
		minWeight: number = 0.7,
	): Priority[] {
		return priorities.filter((p) => p.weight >= minWeight);
	}
}
