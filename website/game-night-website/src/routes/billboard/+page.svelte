<script lang="ts">
	import { copy } from '#lib/copy.ts';
	import { formatDay } from '#lib/dates.ts';
	import { plural } from '#lib/view.ts';
	import Card from '#lib/components/Card.svelte';
	import GameTile from '#lib/components/GameTile.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import RangeFilter from '#lib/components/RangeFilter.svelte';
	import StackedArea from '#lib/components/StackedArea.svelte';
	import StatTile from '#lib/components/StatTile.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const m = $derived(data.music);
	const t = copy.billboard;
	const most = $derived(Math.max(1, ...m.top_songs.map((s) => s.count)));
	const hours = $derived(
		m.kpis.hours < 10 ? m.kpis.hours.toFixed(1) : Math.round(m.kpis.hours).toLocaleString()
	);
</script>

<svelte:head>
	<title>{t.title} · {copy.site.name}</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

{#snippet songName(title: string, url: string | null)}
	{#if url}
		<a href={url} target="_blank" rel="noopener noreferrer nofollow" class="hover:underline">
			{title}
		</a>
	{:else}
		{title}
	{/if}
{/snippet}

{#snippet artwork(title: string, art: string | null)}
	<GameTile emoji="🎵" color="var(--series-neutral)" cover={art ?? ''} name={title} size="sm" />
{/snippet}

<PageHeader title={t.title} intro={t.intro}>
	{#if m.has_history}<RangeFilter range={m.range} />{/if}
</PageHeader>

{#if !m.has_history}
	<p class="cutout p-6 text-center text-ink-2">{t.empty}</p>
{:else if m.recent.length === 0}
	<p class="cutout p-6 text-center text-ink-2">{t.noMatch}</p>
{:else}
	<div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
		<StatTile label={t.plays} value={m.kpis.plays.toLocaleString()} tilt={-0.8} />
		<StatTile label={t.songs} value={m.kpis.songs.toLocaleString()} tilt={0.6} />
		<StatTile label={t.hours} value={hours} note={t.hoursNote} tilt={-0.4} />
		<StatTile label={t.rejected} value={m.kpis.rejected.toLocaleString()} tilt={0.9} />
	</div>

	<div class="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[3fr_2fr]">
		<Card title={t.top} subtitle={t.topNote}>
			<ol class="flex flex-col divide-y divide-grid">
				{#each m.top_songs as s, i (s.key)}
					<li class="flex items-center gap-3 py-2">
						<span class="tnum w-6 shrink-0 text-right text-sm text-muted">{i + 1}</span>
						{@render artwork(s.title, s.art)}
						<div class="min-w-0 flex-1">
							<div class="truncate font-semibold">{@render songName(s.title, s.url)}</div>
							<div class="truncate text-xs text-ink-2">{s.artist ?? ''}</div>
							<div
								class="mt-1 h-1.5 rounded-r-[4px]"
								style:width="max(3px, {(s.count / most) * 100}%)"
								style:background="var(--series-neutral)"
							></div>
						</div>
						<span class="tnum shrink-0 text-sm font-semibold">{plural(s.count, 'play')}</span>
					</li>
				{:else}
					<li class="py-2 text-ink-2">{t.noMatch}</li>
				{/each}
			</ol>
		</Card>

		<div class="flex min-w-0 flex-col gap-6">
			<Card title={t.djs} subtitle={t.djsNote}>
				<ol class="flex flex-col divide-y divide-grid">
					{#each m.djs as dj, i (i)}
						<li class="py-2">
							<div class="flex items-center gap-2">
								<span
									class="inline-block size-3 shrink-0 rounded-[3px]"
									style:background={dj.color}
									aria-hidden="true"
								></span>
								<span class="min-w-0 flex-1 truncate font-semibold">{dj.name}</span>
								<span class="tnum shrink-0 text-sm font-semibold">{plural(dj.count, 'song')}</span>
							</div>
							<div class="mt-0.5 truncate pl-5 text-xs text-ink-2">
								{t.favorite}: {@render songName(dj.favorite.title, dj.favorite.url)}
								({dj.favorite.count}×)
							</div>
						</li>
					{:else}
						<li class="py-2 text-ink-2">{t.noMatch}</li>
					{/each}
				</ol>
			</Card>

			<Card title={t.shame} subtitle={t.shameNote}>
				<ul class="flex flex-col divide-y divide-grid">
					{#each m.rejected as s (s.key)}
						<li class="flex items-center gap-3 py-2">
							<span aria-hidden="true">🚫</span>
							<div class="min-w-0 flex-1">
								<div class="truncate font-semibold">{s.title}</div>
								<div class="truncate text-xs text-ink-2">
									{plural(s.count, 'attempt')}, mostly {s.asked_by ?? t.unknown}
								</div>
							</div>
						</li>
					{:else}
						<li class="py-2 text-ink-2">{t.shameEmpty}</li>
					{/each}
				</ul>
			</Card>
		</div>
	</div>

	<!-- One month is a single point, which an area chart can't draw -->
	{#if m.months.length > 1}
		<div class="mt-6">
			<Card title={t.mix} subtitle={t.mixNote}>
				<StackedArea
					months={m.months}
					series={m.month_series}
					mode="count"
					unit="song"
					label={t.mixNote}
				/>
			</Card>
		</div>
	{/if}

	<div class="mt-6">
		<Card title={t.recent} subtitle={t.recentNote}>
			<div class="-mx-4 overflow-x-auto sm:mx-0">
				<table class="w-full text-left text-sm">
					<thead class="text-xs text-muted">
						<tr class="border-b-2 border-outline">
							<th scope="col" class="py-2 pr-3 pl-4 font-medium sm:pl-0">Song</th>
							<th scope="col" class="py-2 pr-3 font-medium">Requested by</th>
							<th scope="col" class="hidden py-2 pr-3 font-medium whitespace-nowrap sm:table-cell"
								>What happened</th
							>
							<th scope="col" class="hidden py-2 pr-4 font-medium sm:table-cell sm:pr-0">When</th>
						</tr>
					</thead>
					<tbody>
						{#each m.recent as p (p.id)}
							<tr class="border-b border-grid align-middle">
								<td class="w-full max-w-0 py-2 pr-3 pl-4 sm:pl-0">
									<div class="flex items-center gap-3">
										{@render artwork(p.title, p.art)}
										<div class="min-w-0">
											<div class="truncate font-semibold">{@render songName(p.title, p.url)}</div>
											<div class="truncate text-xs text-ink-2">{p.artist ?? ''}</div>
										</div>
									</div>
								</td>
								<td class="max-w-32 truncate py-2 pr-3">
									{p.requester === null ? `📻 ${t.radio}` : p.requester || t.unknown}
								</td>
								<td class="hidden py-2 pr-3 whitespace-nowrap text-ink-2 sm:table-cell">
									{t.outcome[p.outcome]}
								</td>
								<td class="hidden py-2 pr-4 whitespace-nowrap text-ink-2 sm:table-cell sm:pr-0">
									{formatDay(p.day)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>
	</div>
{/if}
