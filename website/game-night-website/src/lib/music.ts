// Pure stats over the RVS Echo music bot's song history, for /billboard. The counting rules
// match the bot's own /billboard command (rvs/game_night/history.py in the RVS-Echo repo).

import { RANGE_DAYS } from './analytics';
import { addDays, dayKey, monthKey, monthRange, nightKey } from './dates';
import { OTHER, OTHER_COLOR, SERIES_SLOTS, seriesVar } from './genres';
import type { MonthBucket, MusicAnalysis, Range, SongPlay, SongStats } from './types';

const TOP_SONGS = 10;
const TOP_DJS = 5;
const TOP_REJECTED = 5;
const RECENT = 30;

/** Radio songs don't count, or the radio would vote for songs that are already popular. */
const counts = (p: SongPlay) => p.source !== 'radio' && p.played_at !== null;

/** Two plays are the same song if the video is the same. Some old songs have no video. */
const songKey = (p: SongPlay) => p.video_id ?? p.title.toLowerCase();

/** YouTube's full-size artwork is 1280px wide, so ask for the small one. */
function art(p: SongPlay) {
	const youtube = p.thumbnail?.startsWith('https://i.ytimg.com/');
	return youtube && /^[\w-]{11}$/.test(p.video_id ?? '')
		? `https://i.ytimg.com/vi/${p.video_id}/mqdefault.jpg`
		: p.thumbnail;
}

function groupBy<K>(plays: SongPlay[], key: (p: SongPlay) => K) {
	const groups = new Map<K, SongPlay[]>();
	for (const p of plays) {
		const k = key(p);
		const group = groups.get(k);
		if (group) group.push(p);
		else groups.set(k, [p]);
	}
	return groups;
}

/** Most first. Plays arrive newest first and the sort is stable, so ties go to the latest. */
function rankSongs(plays: SongPlay[]): (SongStats & { plays: SongPlay[] })[] {
	return [...groupBy(plays, songKey)]
		.map(([key, group]) => ({
			key,
			title: group[0].title,
			artist: group[0].artist,
			url: group[0].url,
			art: art(group[0]),
			count: group.length,
			plays: group
		}))
		.sort((a, b) => b.count - a.count);
}

const stats = ({ key, title, artist, url, art, count }: SongStats): SongStats => ({
	key,
	title,
	artist,
	url,
	art,
	count
});

/** People by Discord id, because names change. Uses their latest name. */
function rankPeople(plays: SongPlay[]) {
	const known = plays.filter((p) => p.requester_id !== null);
	return [...groupBy(known, (p) => p.requester_id!)]
		.map(([id, group]) => ({ id, name: group[0].requester ?? '?', plays: group }))
		.sort((a, b) => b.plays.length - a.plays.length);
}

interface Input {
	/** Newest first */
	plays: SongPlay[];
	range: Range;
	tz: string;
	now?: Date;
}

export function analyzeMusic({ plays, range, tz, now = new Date() }: Input): MusicAnalysis {
	const today = nightKey(now, tz);
	const days = RANGE_DAYS[range];
	const since = days === null ? null : addDays(today, -days);
	const inRange = since ? plays.filter((p) => nightKey(p.requested_at, tz) >= since) : plays;
	const counted = inRange.filter(counts);
	const rejected = inRange.filter((p) => p.outcome === 'banned');
	const songs = rankSongs(counted);

	// Colors come from all-time rank, so changing the range never repaints a person. Names
	// label the chart, so two people with the same name get told apart by number.
	const everyone = rankPeople(plays.filter(counts));
	const fold = everyone.length > SERIES_SLOTS;
	const kept = fold ? everyone.slice(0, SERIES_SLOTS - 1) : everyone;
	const used = new Set<string>([OTHER]);
	const person = new Map<string, { key: string; color: string }>();
	kept.forEach(({ id, name }, i) => {
		let key = name;
		for (let n = 2; used.has(key); n++) key = `${name} (${n})`;
		used.add(key);
		person.set(id, { key, color: seriesVar(i) });
	});
	const other = { key: OTHER, color: OTHER_COLOR };
	const personFor = (id: string | null) => (id !== null && person.get(id)) || other;

	const nights = counted.map((p) => ({ p, month: monthKey(nightKey(p.requested_at, tz)) }));
	const oldest = nights.at(-1)?.month;
	const buckets = new Map<string, MonthBucket>(
		(oldest ? monthRange(oldest, monthKey(today)) : []).map((month) => [
			month,
			{ month, counts: {}, total: 0 }
		])
	);
	const seen = new Set<string>();
	for (const { p, month } of nights) {
		const bucket = buckets.get(month);
		if (!bucket) continue;
		const { key } = personFor(p.requester_id);
		seen.add(key);
		bucket.counts[key] = (bucket.counts[key] ?? 0) + 1;
		bucket.total++;
	}

	// Songs from before the bot kept a history have no listening time, so use their length.
	const seconds = inRange
		.filter((p) => p.played_at !== null)
		.reduce((sum, p) => sum + (p.seconds_played ?? p.duration ?? 0), 0);

	return {
		range,
		has_history: plays.length > 0,
		kpis: {
			plays: counted.length,
			songs: songs.length,
			hours: seconds / 3600,
			rejected: rejected.length
		},
		top_songs: songs.slice(0, TOP_SONGS).map(stats),
		djs: rankPeople(counted)
			.slice(0, TOP_DJS)
			.map((dj) => ({
				name: dj.name,
				count: dj.plays.length,
				favorite: stats(rankSongs(dj.plays)[0]),
				color: personFor(dj.id).color
			})),
		months: [...buckets.values()],
		month_series: [...person.values(), other].filter((s) => seen.has(s.key)),
		rejected: rankSongs(rejected)
			.slice(0, TOP_REJECTED)
			.map((s) => ({ ...stats(s), asked_by: rankPeople(s.plays)[0]?.name ?? null })),
		recent: inRange.slice(0, RECENT).map((p) => ({
			id: p.id,
			title: p.title,
			artist: p.artist,
			url: p.url,
			art: art(p),
			requester: p.source === 'radio' ? null : (p.requester ?? ''),
			outcome: p.outcome,
			day: dayKey(p.requested_at, tz)
		}))
	};
}
