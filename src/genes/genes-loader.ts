import { JsonStore } from "../storage/json-store.js";
import {
	GenesSchema,
	DEFAULT_GENES,
	type Genes,
} from "../types/genes.types.js";
import { FILES } from "../config/constants.js";
import { logger } from "../utils/logger.js";

export class GenesLoader {
	private store: JsonStore<Genes>;
	private cached: Genes | null = null;

	constructor(filePath?: string) {
		this.store = new JsonStore(
			filePath || FILES.GENES,
			GenesSchema,
			DEFAULT_GENES,
		);
	}

	async load(): Promise<Genes> {
		if (this.cached) return this.cached;

		this.cached = await this.store.load();
		logger.debug("Genes loaded:", this.cached.version);
		return this.cached;
	}

	async reload(): Promise<Genes> {
		this.cached = null;
		return this.load();
	}

	// Genes are immutable at runtime - only manual editing allowed
	getVersion(): string {
		return this.cached?.version || "unknown";
	}
}
