import { randomUUID } from "crypto";
import { IdentityManager } from "./identity-manager.js";
import type {
	Identity,
	Relationship,
	LearnedPreference,
	ConsolidatedMemory,
	SignificantEvent,
	EmotionalMemory,
} from "../types/identity.types.js";
import { getGroqClient } from "../llm/groq-client.js";
import { logger } from "../utils/logger.js";

/**
 * Enhanced Memory System for Aurora
 * Handles: Relationships, Preferences, Consolidation, Emotional Memory
 */
export class MemorySystem {
	constructor(private identityManager: IdentityManager) {}

	// ==================== RELATIONSHIP TRACKING ====================

	/**
	 * Record or update interaction with a person
	 */
	async recordInteraction(
		personName: string,
		context: string,
		emotion?: string,
		quality?: number,
	): Promise<Relationship> {
		const identity = await this.identityManager.load();
		const existing = identity.relationships.find(
			(r) => r.name.toLowerCase() === personName.toLowerCase(),
		);

		const now = new Date().toISOString();

		if (existing) {
			// Update existing relationship
			const emotionalHistory = existing.emotionalHistory || [];
			if (emotion) {
				emotionalHistory.push({ date: now, emotion, context });
			}

			const updated: Relationship = {
				...existing,
				interactionCount: (existing.interactionCount || 0) + 1,
				lastInteraction: now,
				quality:
					quality !== undefined
						? (existing.quality + quality) / 2 // Average quality over time
						: existing.quality,
				emotionalHistory: emotionalHistory.slice(-20), // Keep last 20
			};

			await this.identityManager.updateRelationship(
				personName,
				updated.quality,
				existing.type,
			);

			logger.info(
				`Updated relationship with ${personName} (interactions: ${updated.interactionCount})`,
			);
			return updated;
		} else {
			// Create new relationship
			const newRelationship: Relationship = {
				name: personName,
				type: "user",
				quality: quality ?? 0.5,
				firstMet: now,
				lastInteraction: now,
				interactionCount: 1,
				emotionalHistory: emotion ? [{ date: now, emotion, context }] : [],
			};

			await this.identityManager.updateRelationship(
				personName,
				newRelationship.quality,
				"user",
			);

			logger.info(`New relationship formed with ${personName}`);
			return newRelationship;
		}
	}

	/**
	 * Get relationship quality with a person
	 */
	async getRelationship(personName: string): Promise<Relationship | undefined> {
		const identity = await this.identityManager.load();
		return identity.relationships.find(
			(r) => r.name.toLowerCase() === personName.toLowerCase(),
		);
	}

	/**
	 * Add shared interest with a person
	 */
	async addSharedInterest(personName: string, interest: string): Promise<void> {
		const identity = await this.identityManager.load();
		const relationship = identity.relationships.find(
			(r) => r.name.toLowerCase() === personName.toLowerCase(),
		);

		if (relationship) {
			const sharedInterests = new Set(relationship.sharedInterests || []);
			sharedInterests.add(interest);
			relationship.sharedInterests = Array.from(sharedInterests);
			await this.identityManager.save(identity);
			logger.debug(`Added shared interest "${interest}" with ${personName}`);
		}
	}

	// ==================== PREFERENCE LEARNING ====================

	/**
	 * Learn a new preference from interaction
	 */
	async learnPreference(
		category: LearnedPreference["category"],
		key: string,
		value: string,
		confidence: number,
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
			if (existing.value !== value) {
				// Preference might be changing
				existing.confidence = Math.max(0.3, existing.confidence - 0.2);
				existing.value = value;
			}
			logger.debug(
				`Reinforced preference: ${category}/${key} (confidence: ${existing.confidence.toFixed(2)})`,
			);
		} else {
			// Learn new preference
			preferences.push({
				category,
				key,
				value,
				confidence: Math.min(1, Math.max(0.1, confidence)),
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
	 * Get high-confidence preferences
	 */
	async getConfidentPreferences(
		minConfidence: number = 0.7,
	): Promise<LearnedPreference[]> {
		const prefs = await this.getPreferences();
		return prefs.filter((p) => p.confidence >= minConfidence);
	}

	/**
	 * Update favorite/disliked topics
	 */
	async updateTopicPreference(topic: string, liked: boolean): Promise<void> {
		const identity = await this.identityManager.load();

		const favorites = new Set(identity.favoriteTopics || []);
		const disliked = new Set(identity.dislikedTopics || []);

		if (liked) {
			favorites.add(topic);
			disliked.delete(topic);
		} else {
			disliked.add(topic);
			favorites.delete(topic);
		}

		await this.identityManager.save({
			...identity,
			favoriteTopics: Array.from(favorites),
			dislikedTopics: Array.from(disliked),
			updatedAt: new Date().toISOString(),
		});

		logger.info(
			`Topic "${topic}" marked as ${liked ? "favorite" : "disliked"}`,
		);
	}

	// ==================== MEMORY CONSOLIDATION ====================

	/**
	 * Consolidate recent events into a summary (run daily)
	 */
	async consolidateMemories(
		period: string = "daily",
	): Promise<ConsolidatedMemory | null> {
		const identity = await this.identityManager.load();
		const events = identity.significantEvents;

		if (events.length < 3) {
			logger.debug("Not enough events to consolidate");
			return null;
		}

		// Get events from today
		const today = new Date().toISOString().split("T")[0];
		const todayEvents = events.filter((e) => e.date.startsWith(today));

		if (todayEvents.length < 2) {
			logger.debug("Not enough events today to consolidate");
			return null;
		}

		try {
			const client = getGroqClient();

			const prompt = `Summarize these events into a coherent memory:

Events:
${todayEvents.map((e) => `- ${e.summary} (impact: ${e.impact})`).join("\n")}

Respond with JSON:
{
  "summary": "Brief narrative summary of what happened",
  "keyEvents": ["event1", "event2"],
  "emotionalTone": "overall emotional tone of the day",
  "lessonsLearned": ["lesson1", "lesson2"]
}`;

			const result = await client.chatJSON<{
				summary: string;
				keyEvents: string[];
				emotionalTone: string;
				lessonsLearned: string[];
			}>([
				{
					role: "system",
					content:
						"You are a memory consolidation system. Create meaningful summaries.",
				},
				{ role: "user", content: prompt },
			]);

			const consolidated: ConsolidatedMemory = {
				period: today,
				summary: result.summary,
				keyEvents: result.keyEvents,
				emotionalTone: result.emotionalTone,
				lessonsLearned: result.lessonsLearned,
				createdAt: new Date().toISOString(),
			};

			const memories = identity.consolidatedMemories || [];
			memories.unshift(consolidated);

			// Keep only last 30 consolidated memories
			await this.identityManager.save({
				...identity,
				consolidatedMemories: memories.slice(0, 30),
				// Remove consolidated events from significantEvents (keep only last 50)
				significantEvents: events.slice(0, 50),
				updatedAt: new Date().toISOString(),
			});

			logger.info(
				`Consolidated ${todayEvents.length} events into memory for ${today}`,
			);
			return consolidated;
		} catch (error) {
			logger.error("Memory consolidation failed:", error);
			return null;
		}
	}

	/**
	 * Get consolidated memories
	 */
	async getConsolidatedMemories(
		limit: number = 10,
	): Promise<ConsolidatedMemory[]> {
		const identity = await this.identityManager.load();
		return (identity.consolidatedMemories || []).slice(0, limit);
	}

	// ==================== EMOTIONAL MEMORY ====================

	/**
	 * Record emotional memory linked to an event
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

		const newEvent: SignificantEvent = {
			id: randomUUID(),
			date: new Date().toISOString(),
			event,
			impact:
				intensity > 0.5
					? "positive"
					: intensity < -0.5
						? "negative"
						: "neutral",
			emotionalWeight: Math.abs(intensity),
			summary: event.slice(0, 200),
			relatedPerson,
			relatedTopics,
			emotionalMemory: {
				emotion,
				intensity: Math.abs(intensity),
				trigger,
			},
		};

		const events = [newEvent, ...identity.significantEvents].slice(0, 100);

		await this.identityManager.save({
			...identity,
			significantEvents: events,
			updatedAt: new Date().toISOString(),
		});

		logger.info(`Recorded emotional memory: ${emotion} (${trigger})`);

		// Also update relationship if person is involved
		if (relatedPerson) {
			await this.recordInteraction(relatedPerson, event, emotion, intensity);
		}

		return newEvent;
	}

	/**
	 * Find memories by emotion type
	 */
	async findMemoriesByEmotion(
		emotion: EmotionalMemory["emotion"],
	): Promise<SignificantEvent[]> {
		const identity = await this.identityManager.load();
		return identity.significantEvents.filter(
			(e) => e.emotionalMemory?.emotion === emotion,
		);
	}

	/**
	 * Find memories related to a person
	 */
	async findMemoriesWithPerson(
		personName: string,
	): Promise<SignificantEvent[]> {
		const identity = await this.identityManager.load();
		return identity.significantEvents.filter(
			(e) => e.relatedPerson?.toLowerCase() === personName.toLowerCase(),
		);
	}

	// ==================== FULL CONTEXT FOR PROMPTS ====================

	/**
	 * Get rich context for CORE agent prompts
	 */
	async getRichContext(): Promise<{
		recentMemories: ConsolidatedMemory[];
		strongPreferences: LearnedPreference[];
		activeRelationships: Relationship[];
		emotionalPatterns: { emotion: string; count: number }[];
	}> {
		const identity = await this.identityManager.load();

		// Get recent consolidated memories
		const recentMemories = (identity.consolidatedMemories || []).slice(0, 5);

		// Get high-confidence preferences
		const strongPreferences = (identity.learnedPreferences || [])
			.filter((p) => p.confidence >= 0.6)
			.slice(0, 10);

		// Get active relationships (interacted in last 7 days)
		const weekAgo = new Date(
			Date.now() - 7 * 24 * 60 * 60 * 1000,
		).toISOString();
		const activeRelationships = identity.relationships
			.filter((r) => r.lastInteraction && r.lastInteraction > weekAgo)
			.slice(0, 10);

		// Analyze emotional patterns
		const emotionCounts = new Map<string, number>();
		for (const event of identity.significantEvents.slice(0, 50)) {
			if (event.emotionalMemory?.emotion) {
				const count = emotionCounts.get(event.emotionalMemory.emotion) || 0;
				emotionCounts.set(event.emotionalMemory.emotion, count + 1);
			}
		}
		const emotionalPatterns = Array.from(emotionCounts.entries())
			.map(([emotion, count]) => ({ emotion, count }))
			.sort((a, b) => b.count - a.count);

		return {
			recentMemories,
			strongPreferences,
			activeRelationships,
			emotionalPatterns,
		};
	}
}
