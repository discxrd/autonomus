import dayjs from "dayjs";
import type { TimeContext } from "../types/environment.types.js";

export function getTimeContext(): TimeContext {
	const now = dayjs();
	const hour = now.hour();

	let timeOfDay: TimeContext["timeOfDay"];
	if (hour >= 5 && hour < 12) {
		timeOfDay = "morning";
	} else if (hour >= 12 && hour < 17) {
		timeOfDay = "afternoon";
	} else if (hour >= 17 && hour < 21) {
		timeOfDay = "evening";
	} else {
		timeOfDay = "night";
	}

	const dayOfWeek = now.format("dddd") as TimeContext["dayOfWeek"];
	const isWeekend = dayOfWeek === "Saturday" || dayOfWeek === "Sunday";

	return {
		datetime: now.toISOString(),
		dayOfWeek,
		timeOfDay,
		isWeekend,
	};
}
