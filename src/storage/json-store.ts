import { readFile, writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import { dirname } from "path";
import { z } from "zod";
import { logger } from "../utils/logger.js";

export class JsonStore<T> {
	private cache: T | null = null;

	constructor(
		private filePath: string,
		private schema: z.ZodType<T>,
		private defaultValue: T,
	) {}

	async load(): Promise<T> {
		if (this.cache) return this.cache;

		try {
			if (!existsSync(this.filePath)) {
				await this.save(this.defaultValue);
				return this.defaultValue;
			}

			const raw = await readFile(this.filePath, "utf-8");
			const parsed = JSON.parse(raw);

			// Handle empty file or empty object
			if (!parsed || Object.keys(parsed).length === 0) {
				await this.save(this.defaultValue);
				return this.defaultValue;
			}

			const validated = this.schema.parse(parsed);
			this.cache = validated;
			return validated;
		} catch (error) {
			logger.error(`Failed to load ${this.filePath}:`, error);
			await this.save(this.defaultValue);
			return this.defaultValue;
		}
	}

	async save(data: T): Promise<void> {
		try {
			// Validate before saving
			this.schema.parse(data);

			const dir = dirname(this.filePath);
			if (!existsSync(dir)) {
				await mkdir(dir, { recursive: true });
			}

			await writeFile(this.filePath, JSON.stringify(data, null, 2), "utf-8");
			this.cache = data;
			logger.debug(`Saved ${this.filePath}`);
		} catch (error) {
			logger.error(`Failed to save ${this.filePath}:`, error);
			throw error;
		}
	}

	async update(updater: (current: T) => T): Promise<T> {
		const current = await this.load();
		const updated = updater(current);
		await this.save(updated);
		return updated;
	}

	invalidateCache(): void {
		this.cache = null;
	}
}
