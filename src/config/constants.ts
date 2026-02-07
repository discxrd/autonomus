import { join } from "path";

export const DATA_DIR = join(process.cwd(), "data");
export const SESSIONS_DIR = join(DATA_DIR, "sessions");

export const FILES = {
	IDENTITY: join(DATA_DIR, "identity.json"),
	GENES: join(DATA_DIR, "genes.json"),
	EMOTION_STATE: join(DATA_DIR, "emotion-state.json"),
} as const;

export const DEFAULTS = {
	HEARTBEAT_INTERVAL_MINUTES: 15,
	MAX_CONTEXT_TOKENS: 4000,
	MAX_SESSION_HISTORY: 10,
	EMOTION_DECAY_RATE: 0.1, // 10% decay toward baseline per session
} as const;
