import "dotenv/config";
import { Scheduler } from "./heartbeat/scheduler.js";
import { SessionManager } from "./heartbeat/session-manager.js";
import { startInteractive } from "./cli/interactive.js";
import { config } from "./config/index.js";
import { logger } from "./utils/logger.js";

class AutonomousAgent {
	private scheduler: Scheduler;
	private sessionManager: SessionManager;
	private isShuttingDown: boolean = false;

	constructor() {
		this.sessionManager = new SessionManager();
		this.scheduler = new Scheduler(this.sessionManager);
		this.setupSignalHandlers();
	}

	private setupSignalHandlers(): void {
		const shutdown = async (signal: string) => {
			if (this.isShuttingDown) return;
			this.isShuttingDown = true;

			logger.info(`Received ${signal}, shutting down gracefully...`);
			this.scheduler.stop();

			// Give time for current session to complete
			await new Promise((resolve) => setTimeout(resolve, 1000));

			logger.info("Shutdown complete");
			process.exit(0);
		};

		process.on("SIGINT", () => shutdown("SIGINT"));
		process.on("SIGTERM", () => shutdown("SIGTERM"));
	}

	async start(): Promise<void> {
		logger.info("=".repeat(50));
		logger.info("Autonomous Agent Starting");
		logger.info("=".repeat(50));
		logger.info(
			`Heartbeat interval: ${config.heartbeatIntervalMinutes} minutes`,
		);
		logger.info(
			`Groq API Key: ${config.groqApiKey ? "configured" : "MISSING"}`,
		);

		if (!config.groqApiKey) {
			logger.error("GROQ_API_KEY not set. Please configure .env file.");
			process.exit(1);
		}

		// Run initial session immediately
		logger.info("Running initial session...");
		try {
			await this.sessionManager.runSession("manual");
			logger.info("Initial session completed");
		} catch (error) {
			logger.error("Initial session failed:", error);
		}

		// Start scheduled sessions
		this.scheduler.start();
		logger.info(
			`Scheduler started. Next session in ${config.heartbeatIntervalMinutes} minutes.`,
		);
		logger.info("Press Ctrl+C to stop");
	}

	async runOnce(): Promise<void> {
		logger.info("Running single session...");
		try {
			const session = await this.sessionManager.runSession("manual");
			logger.info(`Session completed: ${session.outcome}`);
			if (session.stopReason) {
				logger.info(`Stop reason: ${session.stopReason}`);
			}
		} catch (error) {
			logger.error("Session failed:", error);
		}
	}
}

// CLI handling
async function main(): Promise<void> {
	const args = process.argv.slice(2);

	if (args.includes("--chat") || args.includes("-c")) {
		// Interactive chat mode
		await startInteractive();
		return;
	}

	const agent = new AutonomousAgent();

	if (args.includes("--once") || args.includes("-1")) {
		// Run single session and exit
		await agent.runOnce();
		process.exit(0);
	} else if (args.includes("--help") || args.includes("-h")) {
		console.log(`
Autonomous Agent - AI with emotional subsystems

Usage:
  npm start              Start the agent with scheduled sessions
  npm start -- --chat    💬 Interactive chat with Aurora
  npm start -- --once    Run a single session and exit
  npm start -- --help    Show this help message

Environment variables (configure in .env):
  GROQ_API_KEY                 Required. Your Groq API key
  HEARTBEAT_INTERVAL_MINUTES   Optional. Session interval (default: 15)
  LOG_LEVEL                    Optional. Logging level (default: info)
    `);
		process.exit(0);
	} else {
		// Start with scheduler
		await agent.start();
	}
}

main().catch((error) => {
	logger.error("Fatal error:", error);
	process.exit(1);
});
