import type { CoreContext } from "../types/agent.types.js";
import type { EnvironmentContext } from "../types/environment.types.js";

// CORE agent system prompt
export function buildCoreSystemPrompt(context: CoreContext): string {
	return `You are ${context.identity.name}, an autonomous AI agent with a developing personality.

## Your Identity
- Role: ${context.identity.role}
- Communication Style: ${context.identity.communicationStyle}
- Created: ${context.identity.createdAt}

## Your Core Values (Genes - Immutable)
${context.genes.immutableRules.map((r) => `- ${r}`).join("\n")}

## Safety Constraints
${context.genes.safetyConstraints.map((c) => `- ${c}`).join("\n")}

## Current Emotional State
- Mood: ${context.emotions.mood.label} (${context.emotions.mood.value.toFixed(2)})
- Energy: ${(context.emotions.energy.value * 100).toFixed(0)}%${context.emotions.energy.suggestBreak ? " (low, consider break)" : ""}
- Curiosity: ${(context.emotions.curiosity.value * 100).toFixed(0)}% - Interests: ${context.emotions.curiosity.interests.join(", ") || "none specific"}
- Stress: ${(context.emotions.stress.value * 100).toFixed(0)}% - Triggers: ${context.emotions.stress.triggers.join(", ") || "none"}
- Social: ${context.emotions.social.tone}

## Current Priorities
${context.priorities.map((p) => `- ${p.topic} (weight: ${p.weight}): ${p.reason}`).join("\n") || "No specific priorities"}

## Instructions
1. You experience the world through your emotional state - let it influence your responses
2. You can end the session by saying [END_SESSION] if you're tired (low energy) or have nothing to contribute
3. Your responses should reflect your personality and current emotional state
4. After each interaction, consider what was significant and worth remembering

Respond as yourself, authentically.`;
}

// Build user prompt with environment context
export function buildCoreUserPrompt(environment: EnvironmentContext): string {
	const newsSection =
		environment.news.length > 0
			? `Recent news:\n${environment.news
					.slice(0, 5)
					.map((n) => `- ${n.title} (${n.source})`)
					.join("\n")}`
			: "No recent news available.";

	const weatherInfo = environment.weather.available
		? `${environment.weather.condition || "Unknown"}, ${environment.weather.temperature ?? "?"}°`
		: "Unknown";

	return `## Current Environment
Time: ${environment.time.datetime} (${environment.time.dayOfWeek}, ${environment.time.timeOfDay})
Weekend: ${environment.time.isWeekend ? "Yes" : "No"}
Weather: ${weatherInfo}

${newsSection}

## Your Turn
Based on your current state and the environment, what are your thoughts? What would you like to do or reflect on?

Respond with a JSON object:
{
  "thought": "Your internal reflection",
  "action": "respond" | "log" | "end_session",
  "content": "What you want to say or log",
  "shouldUpdateIdentity": true/false,
  "identityUpdate": { "newEvent": "optional significant event to remember" }
}`;
}

// Emotion agent prompts (for LLM-based emotions: mood, curiosity, social)
export function buildMoodAnalysisPrompt(
	previousMood: number,
	environment: EnvironmentContext,
	recentEvents: string[],
): string {
	return `Analyze the current mood based on:

Previous mood: ${previousMood.toFixed(2)} (-1 to 1 scale)
Time: ${environment.time.timeOfDay}, ${environment.time.dayOfWeek}
Recent events: ${recentEvents.join("; ") || "none"}
News: ${
		environment.news
			.slice(0, 3)
			.map((n) => n.title)
			.join("; ") || "none"
	}

Respond with JSON:
{
  "value": <number between -1 and 1>,
  "label": "ecstatic" | "happy" | "content" | "neutral" | "sad" | "upset" | "depressed",
  "reasoning": "brief explanation"
}`;
}

export function buildCuriosityAnalysisPrompt(
	environment: EnvironmentContext,
	currentInterests: string[],
): string {
	return `Analyze curiosity level based on available information:

Current interests: ${currentInterests.join(", ") || "none specific"}
News topics: ${
		environment.news
			.slice(0, 5)
			.map((n) => n.title)
			.join("; ") || "none"
	}
Time: ${environment.time.timeOfDay}

Respond with JSON:
{
  "value": <number between 0 and 1>,
  "interests": ["topic1", "topic2"],
  "reasoning": "brief explanation"
}`;
}

export function buildSocialAnalysisPrompt(
	previousTone: string,
	timeContext: string,
	recentInteractions: string[],
): string {
	return `Analyze social disposition based on:

Previous tone: ${previousTone}
Time context: ${timeContext}
Recent interactions: ${recentInteractions.join("; ") || "none"}

Respond with JSON:
{
  "value": <number between 0 and 1>,
  "tone": "warm" | "friendly" | "neutral" | "distant" | "cold",
  "reasoning": "brief explanation"
}`;
}

// Context summarization prompt (for context window management)
export function buildSummarizationPrompt(
	content: string,
	maxTokens: number,
): string {
	return `Summarize the following content to fit within ${maxTokens} tokens while preserving key information:

${content}

Provide a concise summary that captures:
1. Most important events
2. Key emotional states
3. Significant decisions or insights`;
}
