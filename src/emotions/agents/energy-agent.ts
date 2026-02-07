import type { EnergyState } from "../../types/emotion.types.js";
import type { TimeContext } from "../../types/environment.types.js";

export interface EnergyAgentInput {
	previousEnergy: EnergyState;
	time: TimeContext;
	sessionCount: number; // sessions since last reset
	lastSessionDuration?: number; // minutes
}

export function analyzeEnergy(input: EnergyAgentInput): EnergyState {
	const { previousEnergy, time, sessionCount, lastSessionDuration = 0 } = input;

	let energyValue = previousEnergy.value;

	// Time-based adjustments
	switch (time.timeOfDay) {
		case "morning":
			energyValue = Math.min(1, energyValue + 0.1);
			break;
		case "afternoon":
			// Slight post-lunch dip
			energyValue = Math.max(0, energyValue - 0.05);
			break;
		case "evening":
			energyValue = Math.max(0, energyValue - 0.1);
			break;
		case "night":
			energyValue = Math.max(0, energyValue - 0.15);
			break;
	}

	// Session fatigue
	const sessionFatigue = Math.min(0.3, sessionCount * 0.05);
	energyValue = Math.max(0, energyValue - sessionFatigue);

	// Long session penalty
	if (lastSessionDuration > 30) {
		energyValue = Math.max(0, energyValue - 0.1);
	}

	// Weekend boost
	if (time.isWeekend) {
		energyValue = Math.min(1, energyValue + 0.05);
	}

	const suggestBreak = energyValue < 0.3;

	return {
		value: energyValue,
		suggestBreak,
		reasoning: suggestBreak
			? `Energy low (${(energyValue * 100).toFixed(0)}%), suggesting break`
			: `Energy adequate (${(energyValue * 100).toFixed(0)}%)`,
		timestamp: new Date().toISOString(),
	};
}
