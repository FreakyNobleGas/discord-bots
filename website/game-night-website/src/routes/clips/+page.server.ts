import { dayKey } from '#lib/dates.ts';
import { primaryEmoji } from '#lib/genres.ts';
import { DEFAULT_GUILD_ID, TIMEZONE, getDataSource } from '#lib/server/data/index.ts';
import type { PageServerLoad } from './$types';

const same = (a: string | null, b: string) => a?.toLowerCase() === b.toLowerCase();

/** Distinct values ignoring case (typed game names vary), sorted for a dropdown. */
function choices(values: (string | null)[]) {
	const byKey = new Map<string, string>();
	for (const v of values) if (v && !byKey.has(v.toLowerCase())) byKey.set(v.toLowerCase(), v);
	return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}

export const load: PageServerLoad = async ({ url }) => {
	const source = getDataSource();
	const [games, clips] = await Promise.all([
		source.getGames(DEFAULT_GUILD_ID),
		source.getClips(DEFAULT_GUILD_ID)
	]);
	const emoji = new Map(games.map((g) => [g.id, primaryEmoji(g.genre_tags, g.name)]));

	// By name, not id, so clips from games that left the rotation can still be filtered.
	const game = url.searchParams.get('game') || null;
	const uploader = url.searchParams.get('uploader') || null;

	return {
		clips: clips
			.filter(
				(c) => (!game || same(c.game_name, game)) && (!uploader || same(c.uploader, uploader))
			)
			.map((c) => ({
				id: c.id,
				video_id: c.video_id,
				title: c.title,
				seconds: c.duration_seconds,
				game: c.game_name,
				emoji: (c.game_id !== null && emoji.get(c.game_id)) || '🎮',
				uploader: c.uploader,
				shared: dayKey(c.shared_at, TIMEZONE),
				uploaded: c.uploaded_at && dayKey(c.uploaded_at, TIMEZONE)
			})),
		total: clips.length,
		game,
		uploader,
		games: choices(clips.map((c) => c.game_name)),
		uploaders: choices(clips.map((c) => c.uploader))
	};
};
