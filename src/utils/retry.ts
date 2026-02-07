import { logger } from "./logger.js";

export interface RetryOptions {
	maxAttempts: number;
	delayMs: number;
	backoffMultiplier?: number;
	onRetry?: (error: Error, attempt: number) => void;
}

export async function withRetry<T>(
	fn: () => Promise<T>,
	options: RetryOptions,
): Promise<T> {
	const { maxAttempts, delayMs, backoffMultiplier = 2, onRetry } = options;

	let lastError: Error | undefined;
	let currentDelay = delayMs;

	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			return await fn();
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error));

			if (attempt === maxAttempts) {
				break;
			}

			logger.warn(
				`Attempt ${attempt}/${maxAttempts} failed, retrying in ${currentDelay}ms...`,
			);
			onRetry?.(lastError, attempt);

			await new Promise((resolve) => setTimeout(resolve, currentDelay));
			currentDelay *= backoffMultiplier;
		}
	}

	throw lastError;
}
