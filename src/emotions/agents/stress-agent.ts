import type { StressState } from "../../types/emotion.types.js";
import type { TimeContext } from "../../types/environment.types.js";

export interface StressAgentInput {
	previousStress: StressState;
	time: TimeContext;
	errorCount: number; // errors in recent sessions
	failedActionsCount: number;
}

export function analyzeStress(input: StressAgentInput): StressState {
	const { previousStress, time, errorCount, failedActionsCount } = input;

	let stressValue = previousStress.value;
	const triggers: string[] = [];

	// Error-based stress
	if (errorCount > 0) {
		stressValue = Math.min(1, stressValue + errorCount * 0.1);
		triggers.push(`${errorCount} recent errors`);
	}

	// Failed actions stress
	if (failedActionsCount > 0) {
		stressValue = Math.min(1, stressValue + failedActionsCount * 0.05);
		triggers.push(`${failedActionsCount} failed actions`);
	}

	// Time-based modulation
	if (time.timeOfDay === "night") {
		stressValue = Math.min(1, stressValue + 0.05);
		if (stressValue > 0.5) {
			triggers.push("late hour");
		}
	}

	// Weekend relaxation
	if (time.isWeekend) {
		stressValue = Math.max(0, stressValue - 0.1);
	}

	// Natural decay
	stressValue = Math.max(0, stressValue * 0.95);

	return {
		value: stressValue,
		triggers,
		reasoning:
			triggers.length > 0
				? `Stress elevated due to: ${triggers.join(", ")}`
				: "Stress levels normal",
		timestamp: new Date().toISOString(),
	};
}
