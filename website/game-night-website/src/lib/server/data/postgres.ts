import { toSqlTimestamp } from '#lib/dates.ts';
import type { Clip, Game, Session, SongPlay } from '#lib/types.ts';
import { db } from '../db/pool';
import type { DataSource } from './source';

// Rows written by the game night bot (bot/database.py). Timestamps leave here in the
// same UTC "YYYY-MM-DD HH:MM:SS" shape the analytics were built on.

type GameRow = Omit<Game, 'added_at'> & { added_at: Date };
type SessionRow = Omit<Session, 'played_on'> & { played_on: Date };
type ClipRow = Omit<Clip, 'shared_at' | 'uploaded_at'> & {
	shared_at: Date;
	uploaded_at: Date | null;
};

type SongPlayRow = Omit<SongPlay, 'requested_at' | 'played_at'> & {
	requested_at: Date;
	played_at: Date | null;
};

export const postgresSource: DataSource = {
	async getGames(guildId) {
		const { rows } = await db().query<GameRow>(
			`SELECT id, guild_id::text, name, rawg_id, rawg_slug, cover_url, genre_tags, added_by, added_at
			 FROM games WHERE guild_id = $1 ORDER BY name`,
			[guildId]
		);
		return rows.map((r) => ({ ...r, added_at: toSqlTimestamp(r.added_at) }));
	},
	async getSessions(guildId) {
		const { rows } = await db().query<SessionRow>(
			`SELECT s.id, s.game_id, s.played_on, s.logged_by, s.notes
			 FROM sessions s JOIN games g ON g.id = s.game_id
			 WHERE g.guild_id = $1 ORDER BY s.played_on`,
			[guildId]
		);
		return rows.map((r) => ({ ...r, played_on: toSqlTimestamp(r.played_on) }));
	},
	async getClips(guildId) {
		const { rows } = await db().query<ClipRow>(
			`SELECT c.id, c.guild_id::text, c.game_id, COALESCE(g.name, c.game_name) AS game_name,
			        c.video_id, c.title, c.duration_seconds, c.uploaded_at, c.uploader, c.shared_at
			 FROM clips c LEFT JOIN games g ON g.id = c.game_id
			 WHERE c.guild_id = $1 ORDER BY c.shared_at DESC, c.id DESC`,
			[guildId]
		);
		return rows.map((r) => ({
			...r,
			shared_at: toSqlTimestamp(r.shared_at),
			uploaded_at: r.uploaded_at && toSqlTimestamp(r.uploaded_at)
		}));
	},
	// Written by the RVS Echo music bot through POST /api/v1/music/plays, not by the game night bot.
	async getSongPlays(guildId) {
		const { rows } = await db().query<SongPlayRow>(
			`SELECT id, guild_id::text, requested_at, requester_id::text, requester, query, source,
			        outcome, played_at, seconds_played, listeners, title, artist, url, video_id,
			        duration, thumbnail
			 FROM song_plays WHERE guild_id = $1 ORDER BY requested_at DESC, id`,
			[guildId]
		);
		return rows.map((r) => ({
			...r,
			requested_at: toSqlTimestamp(r.requested_at),
			played_at: r.played_at && toSqlTimestamp(r.played_at)
		}));
	}
};
