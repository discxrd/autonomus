import type { MoodState } from "../../types/emotion.types.js";
import type { EnvironmentContext } from "../../types/environment.types.js";
import { getGroqClient } from "../../llm/groq-client.js";
import { buildMoodAnalysisPrompt } from "../../llm/prompt-templates.js";
import { logger } from "../../utils/logger.js";

export interface MoodAgentInput {
	previousMood: MoodState;
	environment: EnvironmentContext;
	recentEvents: string[];
}

export async function analyzeMood(input: MoodAgentInput): Promise<MoodState> {
	const { previousMood, environment, recentEvents } = input;

	try {
		const client = getGroqClient();
		const prompt = buildMoodAnalysisPrompt(
			previousMood.value,
			environment,
			recentEvents,
		);

		const result = await client.chatJSON<{
			value: number;
			label: MoodState["label"];
			reasoning: string;
		}>(
			[
				{
					role: "system",
					content:
						"You are an emotional analysis system. Analyze mood based on context.",
				},
				{ role: "user", content: prompt },
			],
			{ temperature: 0.3, maxTokens: 256 },
		);

		return {
			value: Math.max(-1, Math.min(1, result.value)),
			label: result.label,
			reasoning: result.reasoning,
			timestamp: new Date().toISOString(),
		};
	} catch (error) {
		logger.error("Mood analysis failed, returning previous mood:", error);
		return {
			...previousMood,
			timestamp: new Date().toISOString(),
		};
	}
}
