import { JsonStore } from "../storage/json-store.js";
import {
	IdentitySchema,
	DEFAULT_IDENTITY,
	type Identity,
	type Relationship,
} from "../types/identity.types.js";
import { FILES } from "../config/constants.js";
import { logger } from "../utils/logger.js";

export class IdentityManager {
	private store: JsonStore<Identity>;

	constructor(filePath?: string) {
		this.store = new JsonStore(
			filePath || FILES.IDENTITY,
			IdentitySchema,
			DEFAULT_IDENTITY,
		);
	}

	async load(): Promise<Identity> {
		return this.store.load();
	}

	async save(identity: Identity): Promise<void> {
		await this.store.save({
			...identity,
			updatedAt: new Date().toISOString(),
		});
	}

	async updatePreference(key: string, value: string): Promise<Identity> {
		return this.store.update((identity) => ({
			...identity,
			preferences: { ...identity.preferences, [key]: value },
			updatedAt: new Date().toISOString(),
		}));
	}

	async updateRelationship(
		name: string,
		quality: number,
		type?: Relationship["type"],
	): Promise<Identity> {
		return this.store.update((identity) => {
			const existing = identity.relationships.find((r) => r.name === name);

			if (existing) {
				return {
					...identity,
					relationships: identity.relationships.map((r) =>
						r.name === name
							? { ...r, quality, lastInteraction: new Date().toISOString() }
							: r,
					),
					updatedAt: new Date().toISOString(),
				};
			}

			return {
				...identity,
				relationships: [
					...identity.relationships,
					{
						name,
						type: type || "other",
						quality,
						interactionCount: 1,
						firstMet: new Date().toISOString(),
						lastInteraction: new Date().toISOString(),
					},
				],
				updatedAt: new Date().toISOString(),
			};
		});
	}

	async setName(name: string): Promise<Identity> {
		return this.store.update((identity) => ({
			...identity,
			name,
			updatedAt: new Date().toISOString(),
		}));
	}

	async setRole(role: string): Promise<Identity> {
		return this.store.update((identity) => ({
			...identity,
			role,
			updatedAt: new Date().toISOString(),
		}));
	}

	async setCommunicationStyle(style: string): Promise<Identity> {
		return this.store.update((identity) => ({
			...identity,
			communicationStyle: style,
			updatedAt: new Date().toISOString(),
		}));
	}
}
