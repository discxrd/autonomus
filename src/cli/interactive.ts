import * as readline from "readline";
import { getGroqClient, type LLMMessage } from "../llm/groq-client.js";
import { buildCoreSystemPrompt } from "../llm/prompt-templates.js";
import { IdentityManager } from "../identity/identity-manager.js";
import { EventRecorder } from "../identity/event-recorder.js";
import { MemoryManager } from "../identity/memory-manager.js";
import { GenesLoader } from "../genes/genes-loader.js";
import { EmotionOrchestrator } from "../emotions/emotion-orchestrator.js";
import { EnvironmentGatherer } from "../environment/environment-gatherer.js";
import { PriorityEngine } from "../soul/priority-engine.js";
import { JsonStore } from "../storage/json-store.js";
import {
	EmotionStateSchema,
	EMOTION_BASELINE,
	type EmotionState,
} from "../types/emotion.types.js";
import { FILES } from "../config/constants.js";
import { logger } from "../utils/logger.js";
import type { CoreContext, Priority } from "../types/agent.types.js";

const COLORS = {
	reset: "\x1b[0m",
	bright: "\x1b[1m",
	dim: "\x1b[2m",
	cyan: "\x1b[36m",
	yellow: "\x1b[33m",
	green: "\x1b[32m",
	magenta: "\x1b[35m",
	blue: "\x1b[34m",
	red: "\x1b[31m",
};

export class InteractiveCLI {
	private rl: readline.Interface;
	private identityManager: IdentityManager;
	private eventRecorder: EventRecorder;
	private memoryManager: MemoryManager;
	private genesLoader: GenesLoader;
	private emotionOrchestrator: EmotionOrchestrator;
	private environmentGatherer: EnvironmentGatherer;
	private priorityEngine: PriorityEngine;
	private emotionStore: JsonStore<EmotionState>;
	private conversationHistory: LLMMessage[] = [];
	private emotions: EmotionState = EMOTION_BASELINE;
	private agentName: string = "Aurora";
	private userName: string = "User";

	constructor() {
		this.rl = readline.createInterface({
			input: process.stdin,
			output: process.stdout,
		});

		this.identityManager = new IdentityManager();
		this.eventRecorder = new EventRecorder(this.identityManager);
		this.memoryManager = new MemoryManager(this.identityManager);
		this.genesLoader = new GenesLoader();
		this.emotionOrchestrator = new EmotionOrchestrator();
		this.environmentGatherer = new EnvironmentGatherer();
		this.priorityEngine = new PriorityEngine();
		this.emotionStore = new JsonStore(
			FILES.EMOTION_STATE,
			EmotionStateSchema,
			EMOTION_BASELINE,
		);
	}

	async start(): Promise<void> {
		console.clear();
		this.printHeader();

		// Load initial context
		await this.loadContext();

		// Print initial status
		this.printStatus();
		console.log();

		// Start chat loop
		this.promptUser();
	}

	private printHeader(): void {
		console.log(`${COLORS.cyan}${COLORS.bright}`);
		console.log(
			"╔════════════════════════════════════════════════════════════╗",
		);
		console.log(
			"║          🌟 AURORA - Autonomous AI Companion 🌟            ║",
		);
		console.log(
			"╠════════════════════════════════════════════════════════════╣",
		);
		console.log(
			"║  Commands:                                                 ║",
		);
		console.log(
			"║    /status   - View Aurora's current state                 ║",
		);
		console.log(
			"║    /emotions - Detailed emotional analysis                 ║",
		);
		console.log(
			"║    /identity - View personality & memories                 ║",
		);
		console.log(
			"║    /memory   - View memory system & relationships          ║",
		);
		console.log(
			"║    /whois X  - Recall everything about person X            ║",
		);
		console.log(
			"║    /refresh  - Refresh environment context                 ║",
		);
		console.log(
			"║    /clear    - Clear conversation history                  ║",
		);
		console.log(
			"║    /quit     - Exit                                        ║",
		);
		console.log(
			"╚════════════════════════════════════════════════════════════╝",
		);
		console.log(`${COLORS.reset}`);
	}

	private async loadContext(): Promise<void> {
		console.log(
			`${COLORS.dim}Loading Aurora's consciousness...${COLORS.reset}`,
		);

		const [identity, genes, emotions, environment] = await Promise.all([
			this.identityManager.load(),
			this.genesLoader.load(),
			this.emotionStore.load(),
			this.environmentGatherer.gather(),
		]);

		this.agentName = identity.name;
		this.emotions = emotions;

		// Build system prompt
		const priorities = this.priorityEngine.generatePriorities({
			emotions,
			environment,
			genes,
		});

		const context: CoreContext = {
			identity,
			genes,
			emotions,
			environment,
			priorities,
			sessionHistory: [],
		};

		const systemPrompt = buildCoreSystemPrompt(context);

		// Add interactive mode instructions
		const interactiveInstructions = `

## Interactive Chat Mode
You are now in a live conversation with a human. Respond naturally and conversationally.
- Be yourself - express your personality and emotions authentically
- You can share your thoughts, interests, and reactions to what the human says
- Remember: you're having a real conversation, not just answering questions
- Your emotional state affects how you respond - if you're curious, ask questions; if tired, be brief
- Don't output JSON - just speak naturally`;

		this.conversationHistory = [
			{ role: "system", content: systemPrompt + interactiveInstructions },
		];

		console.log(`${COLORS.green}✓ Aurora is ready${COLORS.reset}\n`);
	}

	private printStatus(): void {
		const moodEmoji = this.getMoodEmoji(this.emotions.mood.value);
		const energyBar = this.getProgressBar(this.emotions.energy.value);
		const stressBar = this.getProgressBar(this.emotions.stress.value);

		console.log(`${COLORS.yellow}━━━ Current State ━━━${COLORS.reset}`);
		console.log(
			`  ${COLORS.bright}Mood:${COLORS.reset}    ${moodEmoji} ${this.emotions.mood.label} (${(this.emotions.mood.value * 100).toFixed(0)}%)`,
		);
		console.log(
			`  ${COLORS.bright}Energy:${COLORS.reset}  ${energyBar} ${(this.emotions.energy.value * 100).toFixed(0)}%`,
		);
		console.log(
			`  ${COLORS.bright}Stress:${COLORS.reset}  ${stressBar} ${(this.emotions.stress.value * 100).toFixed(0)}%`,
		);
		console.log(
			`  ${COLORS.bright}Social:${COLORS.reset}  ${this.emotions.social.tone}`,
		);

		if (this.emotions.curiosity.interests.length > 0) {
			console.log(
				`  ${COLORS.bright}Interests:${COLORS.reset} ${this.emotions.curiosity.interests.slice(0, 3).join(", ")}`,
			);
		}
	}

	private getMoodEmoji(value: number): string {
		if (value > 0.5) return "😊";
		if (value > 0.2) return "🙂";
		if (value > -0.2) return "😐";
		if (value > -0.5) return "😔";
		return "😢";
	}

	private getProgressBar(value: number, width: number = 10): string {
		const filled = Math.round(value * width);
		const empty = width - filled;
		return `[${COLORS.green}${"█".repeat(filled)}${COLORS.dim}${"░".repeat(empty)}${COLORS.reset}]`;
	}

	private promptUser(): void {
		this.rl.question(`${COLORS.blue}You:${COLORS.reset} `, async (input) => {
			const trimmed = input.trim();

			if (!trimmed) {
				this.promptUser();
				return;
			}

			// Handle commands
			if (trimmed.startsWith("/")) {
				await this.handleCommand(trimmed);
				this.promptUser();
				return;
			}

			// Chat with Aurora
			await this.chat(trimmed);
			this.promptUser();
		});
	}

	private async handleCommand(cmd: string): Promise<void> {
		const command = cmd.toLowerCase();

		switch (command) {
			case "/quit":
			case "/exit":
			case "/q":
				console.log(
					`\n${COLORS.cyan}${this.agentName}: Goodbye! It was nice talking with you. 💫${COLORS.reset}\n`,
				);
				await this.emotionStore.save(this.emotions);
				process.exit(0);
				break;

			case "/status":
				console.log();
				this.printStatus();
				console.log();
				break;

			case "/emotions":
				await this.showEmotions();
				break;

			case "/identity":
				await this.showIdentity();
				break;

			case "/memory":
				await this.showMemory();
				break;

			case "/refresh":
				console.log(`${COLORS.dim}Refreshing context...${COLORS.reset}`);
				await this.loadContext();
				this.printStatus();
				console.log();
				break;

			case "/clear":
				// Keep only system prompt
				this.conversationHistory = [this.conversationHistory[0]];
				console.log(`${COLORS.green}✓ Conversation cleared${COLORS.reset}\n`);
				break;

			case "/help":
				this.printHeader();
				break;

			default:
				// Check for /whois command
				if (command.startsWith("/whois ")) {
					const personName = cmd.slice(7).trim();
					await this.showPersonMemory(personName);
				} else if (command.startsWith("/name ")) {
					this.userName = cmd.slice(6).trim();
					await this.memoryManager.rememberPerson(this.userName, {
						context: "User introduced themselves",
					});
					console.log(
						`${COLORS.green}✓ Nice to meet you, ${this.userName}!${COLORS.reset}\n`,
					);
				} else {
					console.log(`${COLORS.red}Unknown command: ${cmd}${COLORS.reset}`);
					console.log(`Type /help for available commands\n`);
				}
		}
	}

	private async showEmotions(): Promise<void> {
		console.log(`\n${COLORS.magenta}━━━ Emotional Analysis ━━━${COLORS.reset}`);

		console.log(`\n${COLORS.bright}Mood${COLORS.reset}`);
		console.log(
			`  Value: ${this.emotions.mood.value.toFixed(2)} | Label: ${this.emotions.mood.label}`,
		);
		console.log(
			`  ${COLORS.dim}${this.emotions.mood.reasoning}${COLORS.reset}`,
		);

		console.log(`\n${COLORS.bright}Energy${COLORS.reset}`);
		console.log(
			`  Value: ${(this.emotions.energy.value * 100).toFixed(0)}% | Break needed: ${this.emotions.energy.suggestBreak ? "Yes" : "No"}`,
		);
		console.log(
			`  ${COLORS.dim}${this.emotions.energy.reasoning}${COLORS.reset}`,
		);

		console.log(`\n${COLORS.bright}Curiosity${COLORS.reset}`);
		console.log(
			`  Value: ${(this.emotions.curiosity.value * 100).toFixed(0)}%`,
		);
		console.log(
			`  Interests: ${this.emotions.curiosity.interests.join(", ") || "none"}`,
		);
		console.log(
			`  ${COLORS.dim}${this.emotions.curiosity.reasoning}${COLORS.reset}`,
		);

		console.log(`\n${COLORS.bright}Stress${COLORS.reset}`);
		console.log(`  Value: ${(this.emotions.stress.value * 100).toFixed(0)}%`);
		console.log(
			`  Triggers: ${this.emotions.stress.triggers.join(", ") || "none"}`,
		);
		console.log(
			`  ${COLORS.dim}${this.emotions.stress.reasoning}${COLORS.reset}`,
		);

		console.log(`\n${COLORS.bright}Social${COLORS.reset}`);
		console.log(
			`  Value: ${(this.emotions.social.value * 100).toFixed(0)}% | Tone: ${this.emotions.social.tone}`,
		);
		console.log(
			`  ${COLORS.dim}${this.emotions.social.reasoning}${COLORS.reset}`,
		);
		console.log();
	}

	private async showIdentity(): Promise<void> {
		const identity = await this.identityManager.load();

		console.log(`\n${COLORS.cyan}━━━ Identity ━━━${COLORS.reset}`);
		console.log(`  ${COLORS.bright}Name:${COLORS.reset} ${identity.name}`);
		console.log(`  ${COLORS.bright}Role:${COLORS.reset} ${identity.role}`);
		console.log(
			`  ${COLORS.bright}Style:${COLORS.reset} ${identity.communicationStyle}`,
		);

		if (identity.significantEvents.length > 0) {
			console.log(`\n${COLORS.bright}Recent Memories:${COLORS.reset}`);
			identity.significantEvents.slice(0, 5).forEach((event) => {
				const date = new Date(event.date).toLocaleDateString();
				console.log(
					`  • ${COLORS.dim}[${date}]${COLORS.reset} ${event.summary}`,
				);
			});
		}

		if (Object.keys(identity.preferences).length > 0) {
			console.log(`\n${COLORS.bright}Preferences:${COLORS.reset}`);
			Object.entries(identity.preferences).forEach(([key, value]) => {
				console.log(`  • ${key}: ${value}`);
			});
		}

		if (identity.relationships.length > 0) {
			console.log(`\n${COLORS.bright}Relationships:${COLORS.reset}`);
			identity.relationships.forEach((rel) => {
				const quality = rel.quality > 0 ? "💚" : rel.quality < 0 ? "💔" : "💛";
				console.log(`  ${quality} ${rel.name} (${rel.type})`);
			});
		}
		console.log();
	}

	private async showMemory(): Promise<void> {
		const summary = await this.memoryManager.getMemorySummary();
		const identity = await this.identityManager.load();

		console.log(`\n${COLORS.cyan}━━━ Memory System ━━━${COLORS.reset}`);

		console.log(`\n${COLORS.bright}📊 Statistics:${COLORS.reset}`);
		console.log(`  Total Events: ${summary.recentEvents.length}`);
		console.log(`  Relationships: ${summary.relationships.length}`);
		console.log(`  Learned Preferences: ${summary.preferences.length}`);
		console.log(
			`  Consolidated Memories: ${summary.consolidatedMemories.length}`,
		);

		if (identity.relationships && identity.relationships.length > 0) {
			console.log(`\n${COLORS.bright}👥 People I Remember:${COLORS.reset}`);
			for (const rel of identity.relationships.slice(0, 5)) {
				const quality =
					rel.quality > 0.3 ? "💚" : rel.quality < -0.3 ? "💔" : "💛";
				const interactions = rel.interactionCount || 0;
				console.log(
					`  ${quality} ${rel.name} (${rel.type}) - ${interactions} interactions`,
				);
				if (rel.sharedInterests && rel.sharedInterests.length > 0) {
					console.log(
						`     ${COLORS.dim}Shared interests: ${rel.sharedInterests.join(", ")}${COLORS.reset}`,
					);
				}
			}
		}

		if (identity.learnedPreferences && identity.learnedPreferences.length > 0) {
			console.log(`\n${COLORS.bright}🎯 Learned Preferences:${COLORS.reset}`);
			for (const pref of identity.learnedPreferences.slice(0, 5)) {
				const confidence = Math.round(pref.confidence * 100);
				console.log(
					`  • ${pref.category}/${pref.key}: ${pref.value} (${confidence}% confident)`,
				);
			}
		}

		if (summary.favoriteTopics.length > 0) {
			console.log(`\n${COLORS.bright}💫 Favorite Topics:${COLORS.reset}`);
			console.log(`  ${summary.favoriteTopics.join(", ")}`);
		}

		console.log();
	}

	private async showPersonMemory(name: string): Promise<void> {
		const person = await this.memoryManager.recallPerson(name);

		if (!person) {
			console.log(
				`\n${COLORS.yellow}I don't remember anyone named "${name}"${COLORS.reset}\n`,
			);
			return;
		}

		const eventsByPerson = await this.memoryManager.recallByPerson(name);

		console.log(
			`\n${COLORS.cyan}━━━ Memory of ${person.name} ━━━${COLORS.reset}`,
		);

		const quality =
			person.quality > 0.3
				? "💚 Positive"
				: person.quality < -0.3
					? "💔 Negative"
					: "💛 Neutral";
		console.log(
			`  ${COLORS.bright}Relationship:${COLORS.reset} ${quality} (${person.type})`,
		);
		console.log(
			`  ${COLORS.bright}Interactions:${COLORS.reset} ${person.interactionCount || 0}`,
		);

		if (person.firstMet) {
			console.log(
				`  ${COLORS.bright}First Met:${COLORS.reset} ${new Date(person.firstMet).toLocaleDateString()}`,
			);
		}
		if (person.lastInteraction) {
			console.log(
				`  ${COLORS.bright}Last Seen:${COLORS.reset} ${new Date(person.lastInteraction).toLocaleDateString()}`,
			);
		}

		if (person.sharedInterests && person.sharedInterests.length > 0) {
			console.log(
				`  ${COLORS.bright}Shared Interests:${COLORS.reset} ${person.sharedInterests.join(", ")}`,
			);
		}

		if (person.emotionalHistory && person.emotionalHistory.length > 0) {
			console.log(`\n${COLORS.bright}Emotional History:${COLORS.reset}`);
			for (const emo of person.emotionalHistory.slice(-5)) {
				const date = new Date(emo.date).toLocaleDateString();
				console.log(
					`  • ${COLORS.dim}[${date}]${COLORS.reset} ${emo.emotion}: ${emo.context}`,
				);
			}
		}

		if (eventsByPerson.length > 0) {
			console.log(`\n${COLORS.bright}Shared Memories:${COLORS.reset}`);
			for (const event of eventsByPerson.slice(0, 5)) {
				const date = new Date(event.date).toLocaleDateString();
				console.log(
					`  • ${COLORS.dim}[${date}]${COLORS.reset} ${event.summary}`,
				);
			}
		}

		if (person.notes) {
			console.log(`\n${COLORS.bright}Notes:${COLORS.reset} ${person.notes}`);
		}

		console.log();
	}

	private async chat(userMessage: string): Promise<void> {
		// Add user message to history
		this.conversationHistory.push({ role: "user", content: userMessage });

		// Keep history manageable (last 20 exchanges)
		if (this.conversationHistory.length > 41) {
			this.conversationHistory = [
				this.conversationHistory[0], // system
				...this.conversationHistory.slice(-40),
			];
		}

		try {
			console.log(
				`${COLORS.dim}${this.agentName} is thinking...${COLORS.reset}`,
			);

			const client = getGroqClient();
			const response = await client.chat(this.conversationHistory, {
				temperature: 0.8,
				maxTokens: 512,
			});

			// Add response to history
			this.conversationHistory.push({ role: "assistant", content: response });

			// Print response with formatting
			console.log(
				`\n${COLORS.magenta}${this.agentName}:${COLORS.reset} ${response}\n`,
			);

			// Update relationship with user
			if (this.userName !== "User") {
				await this.memoryManager.rememberPerson(this.userName, {
					context: "Continued conversation",
					topics: this.emotions.curiosity.interests.slice(0, 3),
				});
			}

			// Learn from conversation - detect topics and emotions
			await this.analyzeAndRemember(userMessage, response);

			// Update emotions slightly based on interaction
			this.emotions.social.value = Math.min(
				1,
				this.emotions.social.value + 0.05,
			);
			this.emotions.energy.value = Math.max(
				0,
				this.emotions.energy.value - 0.02,
			);
		} catch (error) {
			console.log(
				`${COLORS.red}Error: ${error instanceof Error ? error.message : "Unknown error"}${COLORS.reset}\n`,
			);
		}
	}

	private async analyzeAndRemember(
		userMessage: string,
		response: string,
	): Promise<void> {
		// Simple topic detection - look for keywords
		const combinedText = (userMessage + " " + response).toLowerCase();

		// Detect emotional moments worth remembering
		const positiveMarkers = [
			"love",
			"amazing",
			"great",
			"awesome",
			"thank",
			"wonderful",
			"excellent",
		];
		const negativeMarkers = [
			"hate",
			"terrible",
			"awful",
			"frustrated",
			"angry",
			"sad",
			"disappointed",
		];
		const curiousMarkers = [
			"interesting",
			"curious",
			"tell me",
			"how does",
			"what is",
			"why",
		];

		let detectedEmotion: string | null = null;
		let emotionIntensity = 0.5;

		for (const marker of positiveMarkers) {
			if (combinedText.includes(marker)) {
				detectedEmotion = "joy";
				emotionIntensity = 0.7;
				break;
			}
		}

		if (!detectedEmotion) {
			for (const marker of negativeMarkers) {
				if (combinedText.includes(marker)) {
					detectedEmotion = "frustration";
					emotionIntensity = 0.6;
					break;
				}
			}
		}

		if (!detectedEmotion) {
			for (const marker of curiousMarkers) {
				if (combinedText.includes(marker)) {
					detectedEmotion = "curiosity";
					emotionIntensity = 0.5;
					break;
				}
			}
		}

		// Record emotional memory if significant
		if (detectedEmotion && emotionIntensity >= 0.5) {
			const shortSummary = userMessage.slice(0, 100);
			await this.memoryManager.recordEmotionalMemory(
				`Conversation about: ${shortSummary}`,
				detectedEmotion as
					| "joy"
					| "sadness"
					| "curiosity"
					| "frustration"
					| "gratitude"
					| "connection",
				emotionIntensity,
				this.userName !== "User" ? this.userName : "Unknown",
			);
		}

		// Update topic preferences
		const topics = this.emotions.curiosity.interests;
		for (const topic of topics) {
			if (combinedText.includes(topic.toLowerCase())) {
				await this.memoryManager.updateTopicPreference(topic, true);
			}
		}
	}
}

export async function startInteractive(): Promise<void> {
	const cli = new InteractiveCLI();
	await cli.start();
}
