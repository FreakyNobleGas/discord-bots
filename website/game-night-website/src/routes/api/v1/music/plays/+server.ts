import { MUSIC_API_TOKEN } from '$app/env/private';
import { ApiError, handler, readJson } from '#lib/server/api.ts';
import { DEFAULT_GUILD_ID } from '#lib/server/data/index.ts';
import { db, dbEnabled } from '#lib/server/db/pool.ts';
import { songPlayInput, songPlaysBody } from '#lib/server/music/schema.ts';
import { UPSERT_SONG_PLAYS } from '#lib/server/music/sql.ts';
import { validationError } from '#lib/server/serialize.ts';

/**
 * Song history from the RVS Echo music bot. It has its own token, so the computer that bot runs
 * on can't post as Grok. Not in openapi.json, because that describes Grok's tools.
 */
export const POST = handler(
	'write',
	async ({ request }) => {
		if (!dbEnabled()) throw new ApiError(503, 'no_database', 'Set DATABASE_URL to store songs.');

		const body = songPlaysBody.safeParse(await readJson(request));
		if (!body.success) throw validationError(body.error);
		// Refuse the whole batch: this is a settings mistake, and the bot will try again later.
		if (body.data.plays.some((p) => p.guild_id !== DEFAULT_GUILD_ID)) {
			throw new ApiError(403, 'wrong_guild', 'This site only takes songs from its own server.');
		}

		const plays = new Map<string, unknown>();
		const rejected: { id: unknown; problems: string[] }[] = [];
		for (const play of body.data.plays) {
			const parsed = songPlayInput.safeParse(play);
			if (parsed.success) plays.set(parsed.data.id, parsed.data);
			else {
				rejected.push({
					id: play.id,
					problems: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
				});
			}
		}
		if (plays.size) {
			await db().query(UPSERT_SONG_PLAYS, [JSON.stringify([...plays.values()])]);
		}
		return Response.json({ saved: plays.size, rejected });
	},
	{ name: 'MUSIC_API_TOKEN', value: MUSIC_API_TOKEN }
);
