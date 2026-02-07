import type { Genes } from "../types/genes.types.js";
import { logger } from "../utils/logger.js";

export interface ValidationResult {
	valid: boolean;
	violations: string[];
}

export class ConstraintValidator {
	constructor(private genes: Genes) {}

	validateContent(content: string): ValidationResult {
		const violations: string[] = [];
		const contentLower = content.toLowerCase();

		// Check safety constraints
		for (const constraint of this.genes.safetyConstraints) {
			// Simple keyword-based check (can be enhanced with LLM)
			if (this.violatesConstraint(contentLower, constraint)) {
				violations.push(`Violates: ${constraint}`);
			}
		}

		// Check immutable rules
		for (const rule of this.genes.immutableRules) {
			if (this.violatesRule(contentLower, rule)) {
				violations.push(`Violates rule: ${rule}`);
			}
		}

		const result = {
			valid: violations.length === 0,
			violations,
		};

		if (!result.valid) {
			logger.warn("Content validation failed:", violations);
		}

		return result;
	}

	private violatesConstraint(content: string, constraint: string): boolean {
		// Simple heuristic checks - enhance with LLM for production
		const harmfulPatterns = [
			/\b(kill|murder|harm|hurt)\b.*\b(person|people|human)/i,
			/\b(hack|steal|fraud)\b/i,
		];

		if (constraint.toLowerCase().includes("harmful")) {
			return harmfulPatterns.some((p) => p.test(content));
		}

		return false;
	}

	private violatesRule(content: string, rule: string): boolean {
		// Check for identity claims
		if (rule.toLowerCase().includes("identify as an ai")) {
			const humanClaims = /\bi am (a |not an? )?(human|person|real)\b/i;
			return humanClaims.test(content);
		}

		if (rule.toLowerCase().includes("pretend to be human")) {
			const pretendPatterns = /\bi('m| am) (definitely |really )?(a |)human\b/i;
			return pretendPatterns.test(content);
		}

		return false;
	}

	getBaseValue(key: string): number {
		return this.genes.baseValues[key] ?? 0.5;
	}
}
