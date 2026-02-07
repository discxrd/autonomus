import { IdentityManager } from "./identity-manager.js";
import type {
	Identity,
	Relationship,
	LearnedPreference,
	ConsolidatedMemory,
	EmotionalMemory,
	SignificantEvent,
} from "../types/identity.types.js";
import { getGroqClient } from "../llm/groq-client.js";
import { logger } from "../utils/logger.js";

/**
 * Enhanced memory system for Aurora
 * Handles: Relationships, Preferences, Consolidation, Emotional Memory
 */
export class MemoryManager {
	constructor(private identityManager: IdentityManager) {}

	// ==================== RELATIONSHIP TRACKING ====================

	/**
	 * Remember or update a person Aurora interacts with
	 */
	async rememberPerson(
		name: string,
		interaction: {
			context: string;
			emotion?: string;
			topics?: string[];
			communicationStyle?: string;
		},
	): Promise<Relationship> {
		const identity = await this.identityManager.load();
		const existing = identity.relationships.find(
			(r) => r.name.toLowerCase() === name.toLowerCase(),
		);

		const now = new Date().toISOString();

		if (existing) {
			// Update existing relationship
			const emotionalHistory = existing.emotionalHistory || [];
			if (interaction.emotion) {
				emotionalHistory.push({
					date: now,
					emotion: interaction.emotion,
					context: interaction.context,
				});
				// Keep last 20 emotional interactions
				if (emotionalHistory.length > 20) emotionalHistory.shift();
			}

			const sharedInterests = existing.sharedInterests || [];
			if (interaction.topics) {
				for (const topic of interaction.topics) {
					if (!sharedInterests.includes(topic)) {
						sharedInterests.push(topic);
					}
				}
			}

			const updated: Relationship = {
				...existing,
				interactionCount: (existing.interactionCount || 0) + 1,
				lastInteraction: now,
				emotionalHistory,
				sharedInterests: sharedInterests.slice(-10), // Keep last 10
				communicationStyle:
					interaction.communicationStyle || existing.communicationStyle,
				// Slightly improve quality with each positive interaction
				quality: Math.min(1, existing.quality + 0.05),
			};

			await this.identityManager.updateRelationship(
				name,
				updated.quality,
				updated.type,
			);
			logger.info(
				`Updated relationship with ${name} (interactions: ${updated.interactionCount})`,
			);
			return updated;
		} else {
			// New relationship
			const newRelationship: Relationship = {
				name,
				type: "user",
				quality: 0.3, // Start positive but neutral
				firstMet: now,
				lastInteraction: now,
				interactionCount: 1,
				communicationStyle: interaction.communicationStyle,
				sharedInterests: interaction.topics || [],
				emotionalHistory: interaction.emotion
					? [
							{
								date: now,
								emotion: interaction.emotion,
								context: interaction.context,
							},
						]
					: [],
			};

			await this.identityManager.updateRelationship(
				name,
				newRelationship.quality,
				newRelationship.type,
			);
			logger.info(`New relationship formed with ${name}`);
			return newRelationship;
		}
	}

	/**
	 * Get what Aurora remembers about a person
	 */
	async recallPerson(name: string): Promise<Relationship | null> {
		const identity = await this.identityManager.load();
		return (
			identity.relationships.find(
				(r) => r.name.toLowerCase() === name.toLowerCase(),
			) || null
		);
	}

	// ==================== PREFERENCE LEARNING ====================

	/**
	 * Learn a preference from interaction
	 */
	async learnPreference(
		category: LearnedPreference["category"],
		key: string,
		value: string,
		learnedFrom: string,
	): Promise<void> {
		const identity = await this.identityManager.load();
		const preferences = identity.learnedPreferences || [];

		const existing = preferences.find(
			(p) => p.category === category && p.key === key,
		);

		if (existing) {
			// Reinforce existing preference
			existing.reinforcementCount = (existing.reinforcementCount || 1) + 1;
			existing.confidence = Math.min(1, existing.confidence + 0.1);
			existing.value = value; // Update if changed
			logger.debug(
				`Reinforced preference: ${category}/${key} (confidence: ${existing.confidence})`,
			);
		} else {
			// New preference
			preferences.push({
				category,
				key,
				value,
				confidence: 0.3, // Start with low confidence
				learnedFrom,
				learnedAt: new Date().toISOString(),
				reinforcementCount: 1,
			});
			logger.info(`Learned new preference: ${category}/${key} = ${value}`);
		}

		await this.identityManager.save({
			...identity,
			learnedPreferences: preferences,
			updatedAt: new Date().toISOString(),
		});
	}

	/**
	 * Get preferences by category
	 */
	async getPreferences(
		category?: LearnedPreference["category"],
	): Promise<LearnedPreference[]> {
		const identity = await this.identityManager.load();
		const prefs = identity.learnedPreferences || [];
		if (category) {
			return prefs.filter((p) => p.category === category);
		}
		return prefs;
	}

	/**
	 * Track favorite/disliked topics
	 */
	async updateTopicPreference(topic: string, liked: boolean): Promise<void> {
		const identity = await this.identityManager.load();
		const favorites = identity.favoriteTopics || [];
		const disliked = identity.dislikedTopics || [];

		if (liked) {
			if (!favorites.includes(topic)) {
				favorites.push(topic);
			}
			const idx = disliked.indexOf(topic);
			if (idx > -1) disliked.splice(idx, 1);
		} else {
			if (!disliked.includes(topic)) {
				disliked.push(topic);
			}
			const idx = favorites.indexOf(topic);
			if (idx > -1) favorites.splice(idx, 1);
		}

		await this.identityManager.save({
			...identity,
			favoriteTopics: favorites.slice(-20),
			dislikedTopics: disliked.slice(-20),
			updatedAt: new Date().toISOString(),
		});
	}

	// ==================== MEMORY CONSOLIDATION ====================

	/**
	 * Consolidate daily memories into a summary
	 * Should be called at end of day or after many sessions
	 */
	async consolidateMemories(
		period: string = "day",
	): Promise<ConsolidatedMemory | null> {
		const identity = await this.identityManager.load();
		const events = identity.significantEvents;

		if (events.length < 3) {
			logger.debug("Not enough events to consolidate");
			return null;
		}

		// Get today's date for period
		const today = new Date().toISOString().split("T")[0];
		const consolidated = identity.consolidatedMemories || [];

		// Check if already consolidated for this period
		if (consolidated.some((c) => c.period === today)) {
			logger.debug(`Already consolidated for ${today}`);
			return null;
		}

		try {
			// Use LLM to summarize
			const client = getGroqClient();
			const eventsText = events
				.slice(0, 10)
				.map((e) => `- ${e.summary} (${e.impact})`)
				.join("\n");

			const response = await client.chatJSON<{
				summary: string;
				keyEvents: string[];
				emotionalTone: string;
				lessonsLearned: string[];
			}>([
				{
					role: "system",
					content:
						"You are a memory consolidation system. Summarize experiences into lasting memories.",
				},
				{
					role: "user",
					content: `Consolidate these recent experiences into a memory summary:

${eventsText}

Respond with JSON:
{
  "summary": "Brief overall summary of this period",
  "keyEvents": ["most important event 1", "event 2"],
  "emotionalTone": "overall emotional character of this period",
  "lessonsLearned": ["insight or lesson learned"]
}`,
				},
			]);

			const memory: ConsolidatedMemory = {
				period: today,
				summary: response.summary,
				keyEvents: response.keyEvents,
				emotionalTone: response.emotionalTone,
				lessonsLearned: response.lessonsLearned,
				createdAt: new Date().toISOString(),
			};

			// Save consolidated memory and prune old events
			consolidated.push(memory);

			await this.identityManager.save({
				...identity,
				consolidatedMemories: consolidated.slice(-30), // Keep 30 days
				// Keep only last 5 events after consolidation
				significantEvents: events.slice(0, 5),
				updatedAt: new Date().toISOString(),
			});

			logger.info(`Consolidated memories for ${today}`);
			return memory;
		} catch (error) {
			logger.error("Memory consolidation failed:", error);
			return null;
		}
	}

	// ==================== EMOTIONAL MEMORY ====================

	/**
	 * Record an emotional memory linked to an event
	 */
	async recordEmotionalMemory(
		event: string,
		emotion: EmotionalMemory["emotion"],
		intensity: number,
		trigger: string,
		relatedPerson?: string,
		relatedTopics?: string[],
	): Promise<SignificantEvent> {
		const identity = await this.identityManager.load();

		const emotionalMemory: EmotionalMemory = {
			emotion,
			intensity: Math.max(0, Math.min(1, intensity)),
			trigger,
		};

		const newEvent: SignificantEvent = {
			id: crypto.randomUUID(),
			date: new Date().toISOString(),
			event,
			impact: this.emotionToImpact(emotion),
			emotionalWeight: intensity,
			summary: event.slice(0, 200),
			relatedPerson,
			relatedTopics,
			emotionalMemory,
		};

		const events = [newEvent, ...identity.significantEvents].slice(0, 100);

		await this.identityManager.save({
			...identity,
			significantEvents: events,
			updatedAt: new Date().toISOString(),
		});

		logger.info(
			`Recorded emotional memory: ${emotion} (${intensity}) - ${event.slice(0, 50)}`,
		);
		return newEvent;
	}

	private emotionToImpact(
		emotion: EmotionalMemory["emotion"],
	): "positive" | "negative" | "neutral" {
		switch (emotion) {
			case "joy":
			case "gratitude":
			case "connection":
				return "positive";
			case "sadness":
			case "frustration":
				return "negative";
			case "curiosity":
			default:
				return "neutral";
		}
	}

	// ==================== MEMORY RETRIEVAL ====================

	/**
	 * Get memories related to a topic
	 */
	async recallByTopic(topic: string): Promise<SignificantEvent[]> {
		const identity = await this.identityManager.load();
		const topicLower = topic.toLowerCase();

		return identity.significantEvents.filter(
			(e) =>
				e.summary.toLowerCase().includes(topicLower) ||
				e.relatedTopics?.some((t) => t.toLowerCase().includes(topicLower)),
		);
	}

	/**
	 * Get memories related to a person
	 */
	async recallByPerson(name: string): Promise<SignificantEvent[]> {
		const identity = await this.identityManager.load();
		const nameLower = name.toLowerCase();

		return identity.significantEvents.filter(
			(e) => e.relatedPerson?.toLowerCase() === nameLower,
		);
	}

	/**
	 * Get emotional memories by emotion type
	 */
	async recallByEmotion(
		emotion: EmotionalMemory["emotion"],
	): Promise<SignificantEvent[]> {
		const identity = await this.identityManager.load();

		return identity.significantEvents.filter(
			(e) => e.emotionalMemory?.emotion === emotion,
		);
	}

	/**
	 * Get full memory summary for context building
	 */
	async getMemorySummary(): Promise<{
		recentEvents: SignificantEvent[];
		relationships: Relationship[];
		preferences: LearnedPreference[];
		consolidatedMemories: ConsolidatedMemory[];
		favoriteTopics: string[];
	}> {
		const identity = await this.identityManager.load();

		return {
			recentEvents: identity.significantEvents.slice(0, 10),
			relationships: identity.relationships,
			preferences: (identity.learnedPreferences || []).filter(
				(p) => p.confidence >= 0.5,
			),
			consolidatedMemories: (identity.consolidatedMemories || []).slice(-5),
			favoriteTopics: identity.favoriteTopics || [],
		};
	}
}
