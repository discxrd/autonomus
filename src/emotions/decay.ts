import type { EmotionState } from "../types/emotion.types.js";
import { EMOTION_BASELINE } from "../types/emotion.types.js";
import { config } from "../config/index.js";

/**
 * Apply decay toward baseline values between sessions.
 * Uses exponential decay with configurable rate.
 */
export function applyEmotionDecay(current: EmotionState): EmotionState {
	const rate = config.emotionDecayRate; // 0.1 = 10% decay

	const decayValue = (current: number, baseline: number): number => {
		const diff = current - baseline;
		return baseline + diff * (1 - rate);
	};

	return {
		mood: {
			...current.mood,
			value: decayValue(current.mood.value, EMOTION_BASELINE.mood.value),
			reasoning: `Decayed from ${current.mood.value.toFixed(2)} toward baseline`,
		},
		energy: {
			...current.energy,
			value: Math.min(
				1,
				decayValue(current.energy.value, EMOTION_BASELINE.energy.value) + 0.1,
			), // Energy recovery
			suggestBreak: false,
			reasoning: "Energy recovered between sessions",
		},
		curiosity: {
			...current.curiosity,
			value: decayValue(
				current.curiosity.value,
				EMOTION_BASELINE.curiosity.value,
			),
		},
		stress: {
			...current.stress,
			value: Math.max(0, current.stress.value * (1 - rate * 2)), // Stress decays faster
			triggers: [],
			reasoning: "Stress reduced between sessions",
		},
		social: {
			...current.social,
			value: decayValue(current.social.value, EMOTION_BASELINE.social.value),
		},
		lastUpdated: new Date().toISOString(),
	};
}
