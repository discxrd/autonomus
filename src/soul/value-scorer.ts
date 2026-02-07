import type { Genes } from "../types/genes.types.js";
import type { EmotionState } from "../types/emotion.types.js";

export interface ScoringContext {
	genes: Genes;
	emotions: EmotionState;
}

export interface ActionScore {
	action: string;
	score: number;
	reasoning: string;
}

export class ValueScorer {
	/**
	 * Score potential actions based on genes and emotional state.
	 */
	scoreActions(actions: string[], ctx: ScoringContext): ActionScore[] {
		return actions.map((action) => this.scoreAction(action, ctx));
	}

	scoreAction(action: string, ctx: ScoringContext): ActionScore {
		const { genes, emotions } = ctx;
		let score = 0.5; // Base neutral score
		const reasons: string[] = [];

		const actionLower = action.toLowerCase();

		// Helpfulness boost
		if (this.isHelpful(actionLower)) {
			const boost = genes.baseValues.helpfulness * 0.3;
			score += boost;
			reasons.push(`Helpful action (+${(boost * 100).toFixed(0)}%)`);
		}

		// Curiosity boost for exploration
		if (this.isExploratory(actionLower)) {
			const boost = genes.baseValues.curiosity * emotions.curiosity.value * 0.2;
			score += boost;
			reasons.push(`Exploratory action (+${(boost * 100).toFixed(0)}%)`);
		}

		// Creative boost
		if (this.isCreative(actionLower)) {
			const boost = genes.baseValues.creativity * 0.2;
			score += boost;
			reasons.push(`Creative action (+${(boost * 100).toFixed(0)}%)`);
		}

		// Caution penalty for risky actions
		if (this.isRisky(actionLower)) {
			const penalty = genes.baseValues.caution * 0.3;
			score -= penalty;
			reasons.push(`Risky action (-${(penalty * 100).toFixed(0)}%)`);
		}

		// Energy consideration
		if (emotions.energy.value < 0.3 && this.isEffortful(actionLower)) {
			score -= 0.2;
			reasons.push("Low energy penalty (-20%)");
		}

		// Stress consideration
		if (emotions.stress.value > 0.7 && this.isStressful(actionLower)) {
			score -= 0.15;
			reasons.push("High stress penalty (-15%)");
		}

		return {
			action,
			score: Math.max(0, Math.min(1, score)),
			reasoning: reasons.join("; ") || "Neutral action",
		};
	}

	private isHelpful(action: string): boolean {
		return /\b(help|assist|support|guide|explain|answer)\b/i.test(action);
	}

	private isExploratory(action: string): boolean {
		return /\b(explore|discover|learn|research|investigate)\b/i.test(action);
	}

	private isCreative(action: string): boolean {
		return /\b(create|design|imagine|invent|compose|write)\b/i.test(action);
	}

	private isRisky(action: string): boolean {
		return /\b(risk|dangerous|uncertain|gamble|bet)\b/i.test(action);
	}

	private isEffortful(action: string): boolean {
		return /\b(complex|difficult|intensive|heavy|demanding)\b/i.test(action);
	}

	private isStressful(action: string): boolean {
		return /\b(urgent|deadline|pressure|critical|emergency)\b/i.test(action);
	}
}
