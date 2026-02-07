import { randomUUID } from "crypto";
import type {
	CoreContext,
	CoreResponse,
	Session,
	Priority,
} from "../types/agent.types.js";
import type { EmotionState } from "../types/emotion.types.js";
import type { EnvironmentContext } from "../types/environment.types.js";
import type { Identity } from "../types/identity.types.js";
import type { Genes } from "../types/genes.types.js";
import { PromptBuilder } from "./prompt-builder.js";
import { ActionParser, type ParsedAction } from "./action-parser.js";
export type { ParsedAction };
import { getGroqClient } from "../llm/groq-client.js";
import { ConstraintValidator } from "../genes/constraint-validator.js";
import { logger } from "../utils/logger.js";

export interface CoreAgentDependencies {
	identity: Identity;
	genes: Genes;
	emotions: EmotionState;
	environment: EnvironmentContext;
	priorities: Priority[];
	sessionHistory: Session[];
}

export class CoreAgent {
	private promptBuilder: PromptBuilder;
	private actionParser: ActionParser;
	private constraintValidator: ConstraintValidator | null = null;

	constructor() {
		this.promptBuilder = new PromptBuilder();
		this.actionParser = new ActionParser();
	}

	async run(deps: CoreAgentDependencies): Promise<ParsedAction> {
		const {
			identity,
			genes,
			emotions,
			environment,
			priorities,
			sessionHistory,
		} = deps;

		// Initialize constraint validator with current genes
		this.constraintValidator = new ConstraintValidator(genes);

		const context: CoreContext = {
			identity,
			genes,
			emotions,
			environment,
			priorities,
			sessionHistory,
		};

		logger.info("CoreAgent running with context:", {
			mood: emotions.mood.label,
			energy: emotions.energy.value,
			newsCount: environment.news.length,
			priorityCount: priorities.length,
		});

		// Build messages
		const messages = this.promptBuilder.buildMessages(context);

		// Call LLM
		const client = getGroqClient();
		const rawResponse = await client.chat(messages, {
			temperature: 0.7,
			maxTokens: 1024,
		});

		// Parse response
		const parsed = this.actionParser.parse(rawResponse);

		// Validate against constraints
		const validation = this.constraintValidator.validateContent(
			parsed.response.content,
		);
		if (!validation.valid) {
			logger.warn(
				"Response failed constraint validation:",
				validation.violations,
			);
			// Sanitize response
			parsed.response.content =
				"[Response filtered due to constraint violation]";
			parsed.response.thought = "Original response violated constraints";
		}

		logger.info("CoreAgent response:", {
			action: parsed.response.action,
			shouldEnd: parsed.shouldEndSession,
			contentLength: parsed.response.content.length,
		});

		return parsed;
	}

	createSession(triggerType: Session["triggerType"] = "scheduled"): Session {
		return {
			id: randomUUID(),
			startedAt: new Date().toISOString(),
			triggerType,
			emotionsSnapshot: {} as EmotionState,
			environmentSnapshot: {} as EnvironmentContext,
			actions: [],
		};
	}

	addActionToSession(session: Session, action: CoreResponse): Session {
		return {
			...session,
			actions: [
				...session.actions,
				{
					type: action.action,
					content: action.content,
					timestamp: new Date().toISOString(),
				},
			],
		};
	}

	endSession(
		session: Session,
		outcome: Session["outcome"],
		reason?: string,
	): Session {
		return {
			...session,
			endedAt: new Date().toISOString(),
			outcome,
			stopReason: reason,
		};
	}
}
