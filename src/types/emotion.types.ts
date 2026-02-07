import { z } from "zod";

// Individual emotion schemas
export const MoodStateSchema = z.object({
	value: z.number().min(-1).max(1),
	label: z.enum([
		"ecstatic",
		"happy",
		"content",
		"neutral",
		"sad",
		"upset",
		"depressed",
	]),
	reasoning: z.string(),
	timestamp: z.string().datetime(),
});

export const EnergyStateSchema = z.object({
	value: z.number().min(0).max(1),
	suggestBreak: z.boolean(),
	reasoning: z.string(),
	timestamp: z.string().datetime(),
});

export const CuriosityStateSchema = z.object({
	value: z.number().min(0).max(1),
	interests: z.array(z.string()),
	reasoning: z.string(),
	timestamp: z.string().datetime(),
});

export const StressStateSchema = z.object({
	value: z.number().min(0).max(1),
	triggers: z.array(z.string()),
	reasoning: z.string(),
	timestamp: z.string().datetime(),
});

export const SocialStateSchema = z.object({
	value: z.number().min(0).max(1),
	tone: z.enum(["warm", "friendly", "neutral", "distant", "cold"]),
	reasoning: z.string(),
	timestamp: z.string().datetime(),
});

// Combined emotion state
export const EmotionStateSchema = z.object({
	mood: MoodStateSchema,
	energy: EnergyStateSchema,
	curiosity: CuriosityStateSchema,
	stress: StressStateSchema,
	social: SocialStateSchema,
	lastUpdated: z.string().datetime(),
});

// Export types from schemas
export type MoodState = z.infer<typeof MoodStateSchema>;
export type EnergyState = z.infer<typeof EnergyStateSchema>;
export type CuriosityState = z.infer<typeof CuriosityStateSchema>;
export type StressState = z.infer<typeof StressStateSchema>;
export type SocialState = z.infer<typeof SocialStateSchema>;
export type EmotionState = z.infer<typeof EmotionStateSchema>;

// Baseline/default values for decay
export const EMOTION_BASELINE: EmotionState = {
	mood: {
		value: 0,
		label: "neutral",
		reasoning: "baseline",
		timestamp: new Date().toISOString(),
	},
	energy: {
		value: 0.7,
		suggestBreak: false,
		reasoning: "baseline",
		timestamp: new Date().toISOString(),
	},
	curiosity: {
		value: 0.5,
		interests: [],
		reasoning: "baseline",
		timestamp: new Date().toISOString(),
	},
	stress: {
		value: 0.2,
		triggers: [],
		reasoning: "baseline",
		timestamp: new Date().toISOString(),
	},
	social: {
		value: 0.5,
		tone: "neutral",
		reasoning: "baseline",
		timestamp: new Date().toISOString(),
	},
	lastUpdated: new Date().toISOString(),
};
