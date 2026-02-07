import type { CuriosityState } from "../../types/emotion.types.js";
import type { EnvironmentContext } from "../../types/environment.types.js";
import { getGroqClient } from "../../llm/groq-client.js";
import { buildCuriosityAnalysisPrompt } from "../../llm/prompt-templates.js";
import { logger } from "../../utils/logger.js";

export interface CuriosityAgentInput {
	previousCuriosity: CuriosityState;
	environment: EnvironmentContext;
}

export async function analyzeCuriosity(
	input: CuriosityAgentInput,
): Promise<CuriosityState> {
	const { previousCuriosity, environment } = input;

	try {
		const client = getGroqClient();
		const prompt = buildCuriosityAnalysisPrompt(
			environment,
			previousCuriosity.interests,
		);

		const result = await client.chatJSON<{
			value: number;
			interests: string[];
			reasoning: string;
		}>(
			[
				{
					role: "system",
					content:
						"You are a curiosity analysis system. Identify what topics are interesting.",
				},
				{ role: "user", content: prompt },
			],
			{ temperature: 0.5, maxTokens: 256 },
		);

		return {
			value: Math.max(0, Math.min(1, result.value)),
			interests: result.interests.slice(0, 5),
			reasoning: result.reasoning,
			timestamp: new Date().toISOString(),
		};
	} catch (error) {
		logger.error("Curiosity analysis failed:", error);
		return {
			...previousCuriosity,
			timestamp: new Date().toISOString(),
		};
	}
}
