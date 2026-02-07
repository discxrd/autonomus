import cron from "node-cron";
import { SessionManager } from "./session-manager.js";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";

export interface SchedulerConfig {
	intervalMinutes?: number;
	enabled?: boolean;
}

export class Scheduler {
	private sessionManager: SessionManager;
	private cronTask: cron.ScheduledTask | null = null;
	private intervalMinutes: number;
	private isRunning: boolean = false;

	constructor(sessionManager?: SessionManager, cfg?: SchedulerConfig) {
		this.sessionManager = sessionManager || new SessionManager();
		this.intervalMinutes =
			cfg?.intervalMinutes || config.heartbeatIntervalMinutes;
	}

	start(): void {
		if (this.cronTask) {
			logger.warn("Scheduler already running");
			return;
		}

		// Convert minutes to cron expression
		const cronExpression = `*/${this.intervalMinutes} * * * *`;

		logger.info(
			`Starting scheduler with interval: ${this.intervalMinutes} minutes`,
		);
		logger.info(`Cron expression: ${cronExpression}`);

		this.cronTask = cron.schedule(cronExpression, async () => {
			if (this.isRunning) {
				logger.warn("Previous session still running, skipping");
				return;
			}

			this.isRunning = true;
			try {
				await this.sessionManager.runSession("scheduled");
			} catch (error) {
				logger.error("Scheduled session failed:", error);
			} finally {
				this.isRunning = false;
			}
		});

		logger.info("Scheduler started successfully");
	}

	stop(): void {
		if (this.cronTask) {
			this.cronTask.stop();
			this.cronTask = null;
			logger.info("Scheduler stopped");
		}
	}

	async runNow(): Promise<void> {
		if (this.isRunning) {
			logger.warn("Session already running");
			return;
		}

		this.isRunning = true;
		try {
			await this.sessionManager.runSession("manual");
		} finally {
			this.isRunning = false;
		}
	}

	isActive(): boolean {
		return this.cronTask !== null;
	}

	getIntervalMinutes(): number {
		return this.intervalMinutes;
	}

	setIntervalMinutes(minutes: number): void {
		this.intervalMinutes = minutes;
		if (this.cronTask) {
			this.stop();
			this.start();
		}
	}
}
