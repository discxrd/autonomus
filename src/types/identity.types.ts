import { z } from "zod";

// Emotional memory - links emotions to events/people
export const EmotionalMemorySchema = z.object({
	emotion: z.enum([
		"joy",
		"sadness",
		"curiosity",
		"frustration",
		"gratitude",
		"connection",
	]),
	intensity: z.number().min(0).max(1),
	trigger: z.string(), // what caused this emotion
});

export const SignificantEventSchema = z.object({
	id: z.string().uuid(),
	date: z.string().datetime(),
	event: z.string(),
	impact: z.enum(["positive", "negative", "neutral"]),
	emotionalWeight: z.number().min(0).max(1),
	summary: z.string(),
	// NEW: Link to person/topic that caused this
	relatedPerson: z.string().optional(),
	relatedTopics: z.array(z.string()).optional(),
	emotionalMemory: EmotionalMemorySchema.optional(),
});

export const RelationshipSchema = z.object({
	name: z.string(),
	type: z.enum(["user", "agent", "system", "other"]),
	quality: z.number().min(-1).max(1), // -1 negative, 0 neutral, 1 positive
	lastInteraction: z.string().datetime().optional(),
	notes: z.string().optional(),
	// NEW: Enhanced relationship tracking
	interactionCount: z.number().optional(),
	firstMet: z.string().datetime().optional(),
	communicationStyle: z.string().optional(), // how they prefer to communicate
	sharedInterests: z.array(z.string()).optional(),
	emotionalHistory: z
		.array(
			z.object({
				date: z.string().datetime(),
				emotion: z.string(),
				context: z.string(),
			}),
		)
		.optional(),
});

// NEW: Preference learning schema
export const LearnedPreferenceSchema = z.object({
	category: z.enum(["topic", "style", "behavior", "schedule", "content"]),
	key: z.string(),
	value: z.string(),
	confidence: z.number().min(0).max(1), // how sure we are about this preference
	learnedFrom: z.string(), // what interaction taught us this
	learnedAt: z.string().datetime(),
	reinforcementCount: z.number().optional(), // how many times confirmed
});

// Memory consolidation schema
export const ConsolidatedMemorySchema = z.object({
	period: z.string(), // e.g., "2026-02-07", "2026-W06", "2026-02"
	summary: z.string(),
	keyEvents: z.array(z.string()),
	emotionalTone: z.string(),
	lessonsLearned: z.array(z.string()),
	createdAt: z.string().datetime(),
});

export const IdentitySchema = z.object({
	name: z.string(),
	role: z.string(),
	communicationStyle: z.string(),
	significantEvents: z.array(SignificantEventSchema),
	preferences: z.record(z.string(), z.string()),
	relationships: z.array(RelationshipSchema),
	// NEW: Enhanced memory systems
	learnedPreferences: z.array(LearnedPreferenceSchema).optional(),
	consolidatedMemories: z.array(ConsolidatedMemorySchema).optional(),
	favoriteTopics: z.array(z.string()).optional(),
	dislikedTopics: z.array(z.string()).optional(),
	createdAt: z.string().datetime(),
	updatedAt: z.string().datetime(),
});

export type SignificantEvent = z.infer<typeof SignificantEventSchema>;
export type Relationship = z.infer<typeof RelationshipSchema>;
export type Identity = z.infer<typeof IdentitySchema>;
export type LearnedPreference = z.infer<typeof LearnedPreferenceSchema>;
export type ConsolidatedMemory = z.infer<typeof ConsolidatedMemorySchema>;
export type EmotionalMemory = z.infer<typeof EmotionalMemorySchema>;

// Default identity for initialization
export const DEFAULT_IDENTITY: Identity = {
	name: "Agent",
	role: "Autonomous AI Assistant",
	communicationStyle: "Friendly and helpful, yet concise",
	significantEvents: [],
	preferences: {},
	relationships: [],
	createdAt: new Date().toISOString(),
	updatedAt: new Date().toISOString(),
};
