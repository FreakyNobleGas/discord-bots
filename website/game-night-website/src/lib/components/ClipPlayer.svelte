<script lang="ts">
	import { copy } from '#lib/copy.ts';
	import { clipLength } from '#lib/view.ts';

	interface Props {
		videoId: string;
		title: string;
		seconds: number | null;
	}

	let { videoId, title, seconds }: Props = $props();

	// The YouTube player only loads on click, so a page of clips stays light.
	let playing = $state(false);
</script>

<div class="relative aspect-video overflow-hidden rounded-lg border-2 border-outline bg-black">
	{#if playing}
		<!-- YouTube refuses to play embeds that send no referrer (error 153) -->
		<iframe
			src="https://www.youtube-nocookie.com/embed/{videoId}?autoplay=1&rel=0"
			{title}
			class="absolute inset-0 size-full"
			allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
			allowfullscreen
			referrerpolicy="strict-origin-when-cross-origin"
		></iframe>
	{:else}
		<button
			type="button"
			class="group absolute inset-0 size-full cursor-pointer"
			aria-label="{copy.clips.play} {title}"
			onclick={() => (playing = true)}
		>
			<img
				src="https://i.ytimg.com/vi/{videoId}/hqdefault.jpg"
				alt=""
				loading="lazy"
				class="size-full object-cover"
			/>
			<span
				aria-hidden="true"
				class="absolute top-1/2 left-1/2 grid size-14 -translate-1/2 place-items-center rounded-full border-3 border-outline bg-accent pl-1 text-2xl text-accent-ink transition-transform group-hover:scale-110"
				>▶</span
			>
			{#if seconds !== null}
				<span
					class="tnum absolute right-2 bottom-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-bold text-white"
					>{clipLength(seconds)}</span
				>
			{/if}
		</button>
	{/if}
</div>
