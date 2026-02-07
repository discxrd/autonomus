import type { CoreContext } from "../types/agent.types.js";
import type { Session } from "../types/agent.types.js";
import {
	buildCoreSystemPrompt,
	buildCoreUserPrompt,
	buildSummarizationPrompt,
} from "../llm/prompt-templates.js";
import type { LLMMessage } from "../llm/groq-client.js";
import { config } from "../config/index.js";
import { getGroqClient } from "../llm/groq-client.js";
import { logger } from "../utils/logger.js";

export class PromptBuilder {
	private maxTokens: number;

	constructor(maxTokens?: number) {
		this.maxTokens = maxTokens || config.maxContextTokens;
	}

	buildMessages(context: CoreContext): LLMMessage[] {
		const systemPrompt = buildCoreSystemPrompt(context);
		const userPrompt = buildCoreUserPrompt(context.environment);

		const messages: LLMMessage[] = [{ role: "system", content: systemPrompt }];

		// Add session history if available (summarized)
		if (context.sessionHistory.length > 0) {
			const historyContext = this.buildHistoryContext(context.sessionHistory);
			messages.push({
				role: "user",
				content: `Previous session context:\n${historyContext}`,
			});
			messages.push({
				role: "assistant",
				content:
					"I understand my previous context. Ready for the current session.",
			});
		}

		messages.push({ role: "user", content: userPrompt });

		return messages;
	}

	private buildHistoryContext(sessions: Session[]): string {
		// Take last 3 sessions, summarize key points
		const recentSessions = sessions.slice(0, 3);

		return recentSessions
			.map((session) => {
				const actionsSummary = session.actions
					.slice(0, 3)
					.map((a) => `- ${a.type}: ${a.content.slice(0, 100)}`)
					.join("\n");

				return `Session ${session.id.slice(0, 8)} (${session.startedAt}):\n${actionsSummary}`;
			})
			.join("\n\n");
	}

	async summarizeIfNeeded(content: string): Promise<string> {
		// Rough token estimation (4 chars per token)
		const estimatedTokens = Math.ceil(content.length / 4);

		if (estimatedTokens <= this.maxTokens) {
			return content;
		}

		logger.info(
			`Summarizing content from ~${estimatedTokens} to ~${this.maxTokens} tokens`,
		);

		try {
			const client = getGroqClient();
			const prompt = buildSummarizationPrompt(content, this.maxTokens);

			return await client.chat(
				[
					{
						role: "system",
						content: "You are a precise summarizer. Preserve key information.",
					},
					{ role: "user", content: prompt },
				],
				{ temperature: 0.3, maxTokens: this.maxTokens },
			);
		} catch (error) {
			logger.error("Summarization failed, truncating:", error);
			// Fallback: simple truncation
			return content.slice(0, this.maxTokens * 4) + "\n...[truncated]";
		}
	}
}
