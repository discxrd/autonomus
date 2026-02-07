import "dotenv/config";
import { DEFAULTS } from "./constants.js";

export const config = {
	groqApiKey: process.env.GROQ_API_KEY || "",
	heartbeatIntervalMinutes: parseInt(
		process.env.HEARTBEAT_INTERVAL_MINUTES ||
			String(DEFAULTS.HEARTBEAT_INTERVAL_MINUTES),
		10,
	),
	logLevel: process.env.LOG_LEVEL || "info",
	maxContextTokens: DEFAULTS.MAX_CONTEXT_TOKENS,
	maxSessionHistory: DEFAULTS.MAX_SESSION_HISTORY,
	emotionDecayRate: DEFAULTS.EMOTION_DECAY_RATE,
};

export * from "./constants.js";
