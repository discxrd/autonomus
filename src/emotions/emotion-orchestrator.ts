import type { EmotionState } from "../types/emotion.types.js";
import type { EnvironmentContext } from "../types/environment.types.js";
import { analyzeMood, type MoodAgentInput } from "./agents/mood-agent.js";
import { analyzeEnergy, type EnergyAgentInput } from "./agents/energy-agent.js";
import {
	analyzeCuriosity,
	type CuriosityAgentInput,
} from "./agents/curiosity-agent.js";
import { analyzeStress, type StressAgentInput } from "./agents/stress-agent.js";
import { analyzeSocial, type SocialAgentInput } from "./agents/social-agent.js";
import { applyEmotionDecay } from "./decay.js";
import { logger } from "../utils/logger.js";

export interface EmotionOrchestratorContext {
	previousState: EmotionState;
	environment: EnvironmentContext;
	sessionCount: number;
	lastSessionDuration?: number;
	errorCount: number;
	failedActionsCount: number;
	recentEvents: string[];
	recentInteractions: string[];
}

export class EmotionOrchestrator {
	/**
	 * Run all emotion agents in parallel and combine results.
	 * LLM agents (mood, curiosity, social) run async.
	 * Rule-based agents (energy, stress) run sync.
	 */
	async analyze(ctx: EmotionOrchestratorContext): Promise<EmotionState> {
		logger.info("Running emotion analysis...");

		// Prepare inputs for each agent
		const moodInput: MoodAgentInput = {
			previousMood: ctx.previousState.mood,
			environment: ctx.environment,
			recentEvents: ctx.recentEvents,
		};

		const energyInput: EnergyAgentInput = {
			previousEnergy: ctx.previousState.energy,
			time: ctx.environment.time,
			sessionCount: ctx.sessionCount,
			lastSessionDuration: ctx.lastSessionDuration,
		};

		const curiosityInput: CuriosityAgentInput = {
			previousCuriosity: ctx.previousState.curiosity,
			environment: ctx.environment,
		};

		const stressInput: StressAgentInput = {
			previousStress: ctx.previousState.stress,
			time: ctx.environment.time,
			errorCount: ctx.errorCount,
			failedActionsCount: ctx.failedActionsCount,
		};

		const socialInput: SocialAgentInput = {
			previousSocial: ctx.previousState.social,
			time: ctx.environment.time,
			recentInteractions: ctx.recentInteractions,
		};

		// Run all agents in parallel
		const [mood, curiosity, social] = await Promise.all([
			analyzeMood(moodInput),
			analyzeCuriosity(curiosityInput),
			analyzeSocial(socialInput),
		]);

		// Rule-based agents (synchronous)
		const energy = analyzeEnergy(energyInput);
		const stress = analyzeStress(stressInput);

		const newState: EmotionState = {
			mood,
			energy,
			curiosity,
			stress,
			social,
			lastUpdated: new Date().toISOString(),
		};

		logger.info(
			`Emotion analysis complete: mood=${mood.label}, energy=${energy.value.toFixed(2)}, stress=${stress.value.toFixed(2)}`,
		);
		return newState;
	}

	/**
	 * Apply decay to emotions between sessions.
	 */
	decay(state: EmotionState): EmotionState {
		return applyEmotionDecay(state);
	}
}
