import type { CoreResponse } from "../types/agent.types.js";
import { STOP_WORD } from "../types/agent.types.js";
import { logger } from "../utils/logger.js";

export interface ParsedAction {
	response: CoreResponse;
	shouldEndSession: boolean;
	rawOutput: string;
}

export class ActionParser {
	parse(llmOutput: string): ParsedAction {
		const shouldEndSession = llmOutput.includes(STOP_WORD);

		try {
			// Try to extract JSON from response
			const jsonMatch = llmOutput.match(/\{[\s\S]*\}/);

			if (jsonMatch) {
				const parsed = JSON.parse(jsonMatch[0]);

				const response: CoreResponse = {
					thought: parsed.thought || "",
					action: this.normalizeAction(parsed.action),
					content: parsed.content || "",
					shouldUpdateIdentity: parsed.shouldUpdateIdentity || false,
					identityUpdate: parsed.identityUpdate,
				};

				// Override action if stop word detected
				if (shouldEndSession) {
					response.action = "end_session";
				}

				return {
					response,
					shouldEndSession,
					rawOutput: llmOutput,
				};
			}
		} catch (error) {
			logger.warn("Failed to parse JSON response, using fallback:", error);
		}

		// Fallback: treat entire output as content
		return {
			response: {
				thought: "Unable to structure response",
				action: shouldEndSession ? "end_session" : "respond",
				content: llmOutput.replace(STOP_WORD, "").trim(),
				shouldUpdateIdentity: false,
			},
			shouldEndSession,
			rawOutput: llmOutput,
		};
	}

	private normalizeAction(action: string | undefined): CoreResponse["action"] {
		switch (action?.toLowerCase()) {
			case "respond":
				return "respond";
			case "log":
				return "log";
			case "end_session":
				return "end_session";
			default:
				return "respond";
		}
	}

	detectStopWord(content: string): boolean {
		return content.includes(STOP_WORD);
	}
}
