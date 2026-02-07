import { writeFile, mkdir, readdir, readFile } from "fs/promises";
import { existsSync } from "fs";
import { join } from "path";
import { Session, SessionSchema } from "../types/agent.types.js";
import { logger } from "../utils/logger.js";

export class SessionLogger {
	constructor(private sessionsDir: string) {}

	async logSession(session: Session): Promise<void> {
		try {
			if (!existsSync(this.sessionsDir)) {
				await mkdir(this.sessionsDir, { recursive: true });
			}

			const filename = `session_${session.id}_${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
			const filePath = join(this.sessionsDir, filename);

			await writeFile(filePath, JSON.stringify(session, null, 2), "utf-8");
			logger.info(`Session logged: ${filename}`);
		} catch (error) {
			logger.error("Failed to log session:", error);
			throw error;
		}
	}

	async getRecentSessions(limit: number = 10): Promise<Session[]> {
		try {
			if (!existsSync(this.sessionsDir)) {
				return [];
			}

			const files = await readdir(this.sessionsDir);
			const jsonFiles = files
				.filter((f) => f.endsWith(".json"))
				.sort()
				.reverse()
				.slice(0, limit);

			const sessions: Session[] = [];
			for (const file of jsonFiles) {
				try {
					const raw = await readFile(join(this.sessionsDir, file), "utf-8");
					const parsed = SessionSchema.parse(JSON.parse(raw));
					sessions.push(parsed);
				} catch {
					logger.warn(`Failed to parse session file: ${file}`);
				}
			}

			return sessions;
		} catch (error) {
			logger.error("Failed to read sessions:", error);
			return [];
		}
	}
}
