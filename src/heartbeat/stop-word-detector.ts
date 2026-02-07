import { STOP_WORD } from "../types/agent.types.js";
import { logger } from "../utils/logger.js";

export interface StopWordResult {
	detected: boolean;
	reason?: string;
	position?: number;
}

export class StopWordDetector {
	private stopWord: string;

	constructor(stopWord?: string) {
		this.stopWord = stopWord || STOP_WORD;
	}

	detect(content: string): StopWordResult {
		const position = content.indexOf(this.stopWord);
		const detected = position !== -1;

		if (detected) {
			logger.info(`Stop word detected at position ${position}`);

			// Try to extract reason (text after stop word)
			const afterStopWord = content
				.slice(position + this.stopWord.length)
				.trim();
			const reason = afterStopWord.split("\n")[0] || "Agent requested end";

			return {
				detected: true,
				reason,
				position,
			};
		}

		return { detected: false };
	}

	getStopWord(): string {
		return this.stopWord;
	}
}
