import { z } from "zod";

export const RSSItemSchema = z.object({
	title: z.string(),
	link: z.string().url().optional(),
	pubDate: z.string().optional(),
	content: z.string().optional(),
	source: z.string(),
});

export const TimeContextSchema = z.object({
	datetime: z.string().datetime(),
	dayOfWeek: z.enum([
		"Monday",
		"Tuesday",
		"Wednesday",
		"Thursday",
		"Friday",
		"Saturday",
		"Sunday",
	]),
	timeOfDay: z.enum(["morning", "afternoon", "evening", "night"]),
	isWeekend: z.boolean(),
});

export const WeatherContextSchema = z.object({
	temperature: z.number().optional(),
	condition: z.string().optional(),
	location: z.string().optional(),
	available: z.boolean(),
});

export const EnvironmentContextSchema = z.object({
	time: TimeContextSchema,
	weather: WeatherContextSchema,
	news: z.array(RSSItemSchema),
	gatheredAt: z.string().datetime(),
});

export type RSSItem = z.infer<typeof RSSItemSchema>;
export type TimeContext = z.infer<typeof TimeContextSchema>;
export type WeatherContext = z.infer<typeof WeatherContextSchema>;
export type EnvironmentContext = z.infer<typeof EnvironmentContextSchema>;
