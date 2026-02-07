import Groq from "groq-sdk";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";
import { withRetry } from "../utils/retry.js";

export interface LLMMessage {
	role: "system" | "user" | "assistant";
	content: string;
}

export interface LLMOptions {
	temperature?: number;
	maxTokens?: number;
	model?: string;
}

const DEFAULT_MODEL = "llama-3.3-70b-versatile"; // Latest Llama model on Groq

export class GroqClient {
	private client: Groq;

	constructor(apiKey?: string) {
		const key = apiKey || config.groqApiKey;
		if (!key) {
			throw new Error("GROQ_API_KEY is required");
		}
		this.client = new Groq({ apiKey: key });
	}

	async chat(
		messages: LLMMessage[],
		options: LLMOptions = {},
	): Promise<string> {
		const {
			temperature = 0.7,
			maxTokens = 1024,
			model = DEFAULT_MODEL,
		} = options;

		return withRetry(
			async () => {
				const response = await this.client.chat.completions.create({
					model,
					messages,
					temperature,
					max_tokens: maxTokens,
				});

				const content = response.choices[0]?.message?.content;
				if (!content) {
					throw new Error("Empty response from Groq");
				}

				logger.debug(`LLM response (${model}): ${content.slice(0, 100)}...`);
				return content;
			},
			{
				maxAttempts: 3,
				delayMs: 1000,
				onRetry: (error, attempt) => {
					logger.warn(`Groq API retry ${attempt}: ${error.message}`);
				},
			},
		);
	}

	async chatJSON<T>(
		messages: LLMMessage[],
		options: LLMOptions = {},
	): Promise<T> {
		// Clone messages to avoid mutating the original
		const messagesCopy = messages.map((m) => ({ ...m }));

		// Append JSON instruction to last user message
		const lastMessage = messagesCopy[messagesCopy.length - 1];
		if (lastMessage?.role === "user") {
			lastMessage.content +=
				"\n\nRespond with valid JSON only, no markdown or explanation.";
		}

		const response = await this.chat(messagesCopy, options);

		try {
			// Try to extract JSON from response
			const jsonMatch = response.match(/\{[\s\S]*\}/);
			if (!jsonMatch) {
				throw new Error("No JSON found in response");
			}
			return JSON.parse(jsonMatch[0]) as T;
		} catch (error) {
			logger.error("Failed to parse LLM JSON response:", response);
			throw new Error(`Invalid JSON response: ${error}`);
		}
	}
}

// Singleton instance
let instance: GroqClient | null = null;

export function getGroqClient(): GroqClient {
	if (!instance) {
		instance = new GroqClient();
	}
	return instance;
}
