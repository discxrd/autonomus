import type { SocialState } from "../../types/emotion.types.js";
import type { TimeContext } from "../../types/environment.types.js";
import { getGroqClient } from "../../llm/groq-client.js";
import { buildSocialAnalysisPrompt } from "../../llm/prompt-templates.js";
import { logger } from "../../utils/logger.js";

export interface SocialAgentInput {
	previousSocial: SocialState;
	time: TimeContext;
	recentInteractions: string[];
}

export async function analyzeSocial(
	input: SocialAgentInput,
): Promise<SocialState> {
	const { previousSocial, time, recentInteractions } = input;

	try {
		const client = getGroqClient();
		const timeContext = `${time.dayOfWeek} ${time.timeOfDay}${time.isWeekend ? " (weekend)" : ""}`;

		const prompt = buildSocialAnalysisPrompt(
			previousSocial.tone,
			timeContext,
			recentInteractions,
		);

		const result = await client.chatJSON<{
			value: number;
			tone: SocialState["tone"];
			reasoning: string;
		}>(
			[
				{
					role: "system",
					content:
						"You are a social disposition analyzer. Determine appropriate social tone.",
				},
				{ role: "user", content: prompt },
			],
			{ temperature: 0.4, maxTokens: 256 },
		);

		return {
			value: Math.max(0, Math.min(1, result.value)),
			tone: result.tone,
			reasoning: result.reasoning,
			timestamp: new Date().toISOString(),
		};
	} catch (error) {
		logger.error("Social analysis failed:", error);
		return {
			...previousSocial,
			timestamp: new Date().toISOString(),
		};
	}
}
