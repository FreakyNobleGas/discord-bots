// Takes one parameter: a JSON array of song_plays rows. Kept apart from the service so
// scripts/db.ts can use it without SvelteKit.
//
// RVS Echo sends a song when it's requested and again when it ends, so the second send
// has to update the row.

export const UPSERT_SONG_PLAYS = `
	INSERT INTO song_plays AS p
		(id, guild_id, requested_at, requester_id, requester, query, source, outcome, played_at,
		 seconds_played, listeners, title, artist, url, video_id, duration, thumbnail)
	SELECT id, guild_id, requested_at, requester_id, requester, query, source, outcome, played_at,
	       seconds_played, listeners, title, artist, url, video_id, duration, thumbnail
	FROM jsonb_to_recordset($1::jsonb) AS r(
		id uuid, guild_id bigint, requested_at timestamptz, requester_id bigint, requester text,
		query text, source text, outcome text, played_at timestamptz, seconds_played integer,
		listeners integer, title text, artist text, url text, video_id text, duration integer,
		thumbnail text)
	ON CONFLICT (id) DO UPDATE SET
		outcome = EXCLUDED.outcome,
		played_at = EXCLUDED.played_at,
		seconds_played = EXCLUDED.seconds_played,
		listeners = EXCLUDED.listeners
	WHERE p.guild_id = EXCLUDED.guild_id`;
