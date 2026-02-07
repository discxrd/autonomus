import { randomUUID } from "crypto";
import type { Session } from "../types/agent.types.js";
import type { EmotionState } from "../types/emotion.types.js";
import type { EnvironmentContext } from "../types/environment.types.js";
import type { Identity } from "../types/identity.types.js";
import type { Genes } from "../types/genes.types.js";
import { CoreAgent, type ParsedAction } from "../core/agent.js";
import { EmotionOrchestrator } from "../emotions/emotion-orchestrator.js";
import { EnvironmentGatherer } from "../environment/environment-gatherer.js";
import { IdentityManager } from "../identity/identity-manager.js";
import { EventRecorder } from "../identity/event-recorder.js";
import { GenesLoader } from "../genes/genes-loader.js";
import { PriorityEngine } from "../soul/priority-engine.js";
import { SessionLogger } from "../storage/session-logger.js";
import { JsonStore } from "../storage/json-store.js";
import {
	EmotionStateSchema,
	EMOTION_BASELINE,
} from "../types/emotion.types.js";
import { FILES, SESSIONS_DIR } from "../config/constants.js";
import { StopWordDetector } from "./stop-word-detector.js";
import { logger } from "../utils/logger.js";

export interface SessionManagerConfig {
	maxSessionDuration?: number; // minutes
}

export class SessionManager {
	private coreAgent: CoreAgent;
	private emotionOrchestrator: EmotionOrchestrator;
	private environmentGatherer: EnvironmentGatherer;
	private identityManager: IdentityManager;
	private eventRecorder: EventRecorder;
	private genesLoader: GenesLoader;
	private priorityEngine: PriorityEngine;
	private sessionLogger: SessionLogger;
	private emotionStore: JsonStore<EmotionState>;
	private stopWordDetector: StopWordDetector;

	private sessionCount: number = 0;
	private maxDuration: number;

	constructor(config: SessionManagerConfig = {}) {
		this.coreAgent = new CoreAgent();
		this.emotionOrchestrator = new EmotionOrchestrator();
		this.environmentGatherer = new EnvironmentGatherer();
		this.identityManager = new IdentityManager();
		this.eventRecorder = new EventRecorder(this.identityManager);
		this.genesLoader = new GenesLoader();
		this.priorityEngine = new PriorityEngine();
		this.sessionLogger = new SessionLogger(SESSIONS_DIR);
		this.emotionStore = new JsonStore(
			FILES.EMOTION_STATE,
			EmotionStateSchema,
			EMOTION_BASELINE,
		);
		this.stopWordDetector = new StopWordDetector();
		this.maxDuration = config.maxSessionDuration || 30;
	}

	async runSession(
		triggerType: Session["triggerType"] = "scheduled",
	): Promise<Session> {
		const sessionId = randomUUID();
		const startTime = Date.now();

		logger.info(`Starting session ${sessionId} (trigger: ${triggerType})`);

		try {
			// 1. Load all context
			const [identity, genes, previousEmotions, environment] =
				await Promise.all([
					this.identityManager.load(),
					this.genesLoader.load(),
					this.emotionStore.load(),
					this.environmentGatherer.gather(),
				]);

			// 2. Apply emotion decay from previous session
			const decayedEmotions = this.emotionOrchestrator.decay(previousEmotions);

			// 3. Run emotion analysis
			const recentEvents = (await this.eventRecorder.getRecentEvents(5)).map(
				(e) => e.summary,
			);

			const emotions = await this.emotionOrchestrator.analyze({
				previousState: decayedEmotions,
				environment,
				sessionCount: this.sessionCount,
				errorCount: 0,
				failedActionsCount: 0,
				recentEvents,
				recentInteractions: [],
			});

			// 4. Generate priorities
			const priorities = this.priorityEngine.generatePriorities({
				emotions,
				environment,
				genes,
			});

			// 5. Get session history
			const sessionHistory = await this.sessionLogger.getRecentSessions(5);

			// 6. Create session object
			let session: Session = {
				id: sessionId,
				startedAt: new Date().toISOString(),
				triggerType,
				emotionsSnapshot: emotions,
				environmentSnapshot: environment,
				actions: [],
			};

			// 7. Run core agent
			const result = await this.coreAgent.run({
				identity,
				genes,
				emotions,
				environment,
				priorities,
				sessionHistory,
			});

			// 8. Process result
			session = this.coreAgent.addActionToSession(session, result.response);

			// 9. Handle identity updates
			if (
				result.response.shouldUpdateIdentity &&
				result.response.identityUpdate
			) {
				await this.handleIdentityUpdate(result.response.identityUpdate);
			}

			// 10. Save emotion state
			await this.emotionStore.save(emotions);

			// 11. Determine session outcome
			let outcome: Session["outcome"] = "completed";
			let stopReason: string | undefined;

			if (result.shouldEndSession) {
				const stopResult = this.stopWordDetector.detect(result.rawOutput);
				stopReason = stopResult.reason;
				outcome = "stopped";
			}

			session = this.coreAgent.endSession(session, outcome, stopReason);

			// 12. Log session
			await this.sessionLogger.logSession(session);

			this.sessionCount++;
			const duration = (Date.now() - startTime) / 1000;
			logger.info(
				`Session ${sessionId} completed in ${duration.toFixed(1)}s (outcome: ${outcome})`,
			);

			return session;
		} catch (error) {
			logger.error(`Session ${sessionId} failed:`, error);

			const failedSession: Session = {
				id: sessionId,
				startedAt: new Date().toISOString(),
				endedAt: new Date().toISOString(),
				triggerType,
				emotionsSnapshot: EMOTION_BASELINE,
				environmentSnapshot: {} as EnvironmentContext,
				actions: [],
				outcome: "error",
				stopReason: error instanceof Error ? error.message : "Unknown error",
			};

			await this.sessionLogger.logSession(failedSession);
			return failedSession;
		}
	}

	private async handleIdentityUpdate(update: {
		newEvent?: string;
		newPreference?: { key: string; value: string };
		relationshipUpdate?: { name: string; quality: number };
	}): Promise<void> {
		if (update.newEvent) {
			await this.eventRecorder.recordEvent(update.newEvent, "neutral", 0.5);
		}

		if (update.newPreference) {
			await this.identityManager.updatePreference(
				update.newPreference.key,
				update.newPreference.value,
			);
		}

		if (update.relationshipUpdate) {
			await this.identityManager.updateRelationship(
				update.relationshipUpdate.name,
				update.relationshipUpdate.quality,
			);
		}
	}

	getSessionCount(): number {
		return this.sessionCount;
	}

	resetSessionCount(): void {
		this.sessionCount = 0;
	}
}
