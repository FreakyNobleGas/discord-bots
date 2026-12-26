<script lang="ts">
	import { copy } from '#lib/copy.ts';
	import { formatDay } from '#lib/dates.ts';
	import { plural } from '#lib/view.ts';
	import ClipPlayer from '#lib/components/ClipPlayer.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const filters = $derived([
		{
			name: 'game',
			label: copy.clips.game,
			all: copy.clips.allGames,
			value: data.game,
			options: data.games
		},
		{
			name: 'uploader',
			label: copy.clips.uploader,
			all: copy.clips.allUploaders,
			value: data.uploader,
			options: data.uploaders
		}
	]);
	const filtered = $derived(Boolean(data.game || data.uploader));
	const isPicked = (option: string, value: string | null) =>
		option.toLowerCase() === value?.toLowerCase();
</script>

<svelte:head>
	<title>{copy.clips.title} · {copy.site.name}</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<PageHeader title={copy.clips.title} intro={copy.clips.intro}>
	{#if data.total > 0}
		<form method="GET" class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
			{#each filters as f (f.name)}
				<label class="flex items-center gap-2">
					<span class="text-ink-2">{f.label}</span>
					<select
						name={f.name}
						class="max-w-48 rounded-md border-2 border-outline bg-paper px-2 py-1 font-semibold"
						onchange={(e) => e.currentTarget.form?.requestSubmit()}
					>
						<option value="" selected={!f.value}>{f.all}</option>
						{#each f.options as option (option)}
							<option value={option} selected={isPicked(option, f.value)}>{option}</option>
						{/each}
					</select>
				</label>
			{/each}
			<noscript><button class="cutout-sm px-2 py-1">Filter</button></noscript>
		</form>
	{/if}
</PageHeader>

{#if data.total === 0}
	<p class="cutout p-6 text-center text-ink-2">{copy.clips.empty}</p>
{:else}
	<p class="mb-4 text-sm text-ink-2" aria-live="polite">
		{filtered
			? `${data.clips.length} of ${plural(data.total, 'clip')}`
			: plural(data.total, 'clip')}
		{#if filtered}· <a href="/clips" class="font-semibold text-ink underline">{copy.clips.clear}</a
			>{/if}
	</p>
	{#if data.clips.length === 0}
		<p class="cutout p-6 text-center text-ink-2">{copy.clips.noMatch}</p>
	{/if}
	<ul class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
		{#each data.clips as c (c.id)}
			<li class="cutout flex flex-col p-3">
				<ClipPlayer videoId={c.video_id} title={c.title} seconds={c.seconds} />
				<h2 class="mt-3 font-bold wrap-anywhere text-ink">{c.title}</h2>
				<div class="mt-2 flex flex-1 flex-wrap items-start gap-1.5">
					{#if c.game}
						<a
							href="/clips?game={encodeURIComponent(c.game)}"
							class="chip max-w-full no-underline hover:underline"
							><span aria-hidden="true">{c.emoji}</span><span class="truncate">{c.game}</span></a
						>
					{:else}
						<span class="chip italic">{copy.clips.noGame}</span>
					{/if}
					<a
						href="/clips?uploader={encodeURIComponent(c.uploader)}"
						class="chip max-w-full no-underline hover:underline"
						><span aria-hidden="true">👤</span><span class="truncate">{c.uploader}</span></a
					>
				</div>
				<footer
					class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-grid pt-2 text-xs text-muted"
				>
					<span>{copy.clips.shared} {formatDay(c.shared)}</span>
					{#if c.uploaded}<span>{copy.clips.uploaded} {formatDay(c.uploaded)}</span>{/if}
					<a
						href="https://www.youtube.com/watch?v={c.video_id}"
						target="_blank"
						rel="noopener noreferrer nofollow"
						class="font-semibold text-ink underline">{copy.clips.watch} ↗</a
					>
				</footer>
			</li>
		{/each}
	</ul>
{/if}
