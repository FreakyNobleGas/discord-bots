import { z } from 'zod';
import { httpUrlValue } from '../feed/schema';

// RVS Echo treats a rejected song as delivered and won't send it again. So only reject what
// can't be stored: cut long text short, and drop a link that isn't http(s).

// Postgres text can't hold NUL characters.
const cut = (max: number) => z.string().transform((s) => s.replaceAll('\0', '').slice(0, max));
const maybeText = (max: number) =>
	cut(max)
		.nullish()
		.transform((v) => v || null);
const maybeUrl = httpUrlValue.nullable().catch(null);
const maybeCount = z.number().int().min(0).max(2_000_000_000).nullable().catch(null);
const snowflake = z.string().regex(/^\d{1,19}$/, 'must be a numeric Discord id');
const time = z.iso.datetime({ offset: true });

/** Just enough to check where a batch is going before looking at each song. */
export const songPlaysBody = z.object({
	plays: z
		.array(z.looseObject({ guild_id: snowflake }))
		.min(1)
		.max(100)
});

export const songPlayInput = z.object({
	id: z.uuid(),
	guild_id: snowflake,
	requested_at: time,
	requester_id: snowflake.nullable(),
	requester: maybeText(100),
	query: maybeText(500),
	source: z.enum(['request', 'radio', 'backfill']),
	outcome: z.enum(['queued', 'played', 'skipped', 'stopped', 'banned', 'failed', 'interrupted']),
	played_at: time.nullable(),
	seconds_played: maybeCount,
	listeners: maybeCount,
	title: cut(300).refine((s) => s.trim(), 'must not be empty'),
	artist: maybeText(200),
	url: maybeUrl,
	video_id: maybeText(200),
	duration: maybeCount,
	thumbnail: maybeUrl
});
