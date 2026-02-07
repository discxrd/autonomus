import { randomUUID } from "crypto";
import { IdentityManager } from "./identity-manager.js";
import type { SignificantEvent, Identity } from "../types/identity.types.js";
import { logger } from "../utils/logger.js";

export class EventRecorder {
	private maxEvents: number;

	constructor(
		private identityManager: IdentityManager,
		maxEvents: number = 100,
	) {
		this.maxEvents = maxEvents;
	}

	async recordEvent(
		event: string,
		impact: SignificantEvent["impact"],
		emotionalWeight: number = 0.5,
	): Promise<Identity> {
		const newEvent: SignificantEvent = {
			id: randomUUID(),
			date: new Date().toISOString(),
			event,
			impact,
			emotionalWeight: Math.max(0, Math.min(1, emotionalWeight)),
			summary: event.slice(0, 200),
		};

		const identity = await this.identityManager.load();

		// Add new event, trim to max
		const events = [newEvent, ...identity.significantEvents].slice(
			0,
			this.maxEvents,
		);

		const updated: Identity = {
			...identity,
			significantEvents: events,
			updatedAt: new Date().toISOString(),
		};

		await this.identityManager.save(updated);
		logger.info(`Recorded event: ${event.slice(0, 50)}... (impact: ${impact})`);

		return updated;
	}

	async getRecentEvents(limit: number = 10): Promise<SignificantEvent[]> {
		const identity = await this.identityManager.load();
		return identity.significantEvents.slice(0, limit);
	}

	async getSignificantEvents(
		minWeight: number = 0.7,
	): Promise<SignificantEvent[]> {
		const identity = await this.identityManager.load();
		return identity.significantEvents.filter(
			(e) => e.emotionalWeight >= minWeight,
		);
	}
}
