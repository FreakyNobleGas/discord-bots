import { parseRange } from '#lib/analytics.ts';
import { analyzeMusic } from '#lib/music.ts';
import { DEFAULT_GUILD_ID, TIMEZONE, getDataSource } from '#lib/server/data/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const range = parseRange(url.searchParams.get('range'));
	const plays = await getDataSource().getSongPlays(DEFAULT_GUILD_ID);
	return { music: analyzeMusic({ plays, range, tz: TIMEZONE }) };
};
