export {
	EmotionOrchestrator,
	type EmotionOrchestratorContext,
} from "./emotion-orchestrator.js";
export { applyEmotionDecay } from "./decay.js";

// Individual agents (for testing/direct use)
export { analyzeMood } from "./agents/mood-agent.js";
export { analyzeEnergy } from "./agents/energy-agent.js";
export { analyzeCuriosity } from "./agents/curiosity-agent.js";
export { analyzeStress } from "./agents/stress-agent.js";
export { analyzeSocial } from "./agents/social-agent.js";
