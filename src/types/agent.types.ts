import { z } from "zod";
import type { EmotionState } from "./emotion.types.js";
import type { Identity } from "./identity.types.js";
import type { Genes } from "./genes.types.js";
import type { EnvironmentContext } from "./environment.types.js";

// Session types
export const SessionSchema = z.object({
	id: z.string().uuid(),
	startedAt: z.string().datetime(),
	endedAt: z.string().datetime().optional(),
	triggerType: z.enum(["scheduled", "manual", "event"]),
	emotionsSnapshot: z.any(), // EmotionState
	environmentSnapshot: z.any(), // EnvironmentContext
	actions: z.array(
		z.object({
			type: z.string(),
			content: z.string(),
			timestamp: z.string().datetime(),
		}),
	),
	outcome: z.enum(["completed", "stopped", "error"]).optional(),
	stopReason: z.string().optional(),
});

export type Session = z.infer<typeof SessionSchema>;

// Soul priority types
export const PrioritySchema = z.object({
	topic: z.string(),
	weight: z.number().min(0).max(1),
	reason: z.string(),
});

export type Priority = z.infer<typeof PrioritySchema>;

// Context passed to CORE agent
export interface CoreContext {
	identity: Identity;
	genes: Genes;
	emotions: EmotionState;
	environment: EnvironmentContext;
	priorities: Priority[];
	sessionHistory: Session[];
}

// CORE agent response
export interface CoreResponse {
	thought: string;
	action: "respond" | "log" | "end_session";
	content: string;
	emotionUpdates?: Partial<EmotionState>;
	shouldUpdateIdentity?: boolean;
	identityUpdate?: {
		newEvent?: string;
		newPreference?: { key: string; value: string };
		relationshipUpdate?: { name: string; quality: number };
	};
}

// Stop word detection
export const STOP_WORD = "[END_SESSION]";
