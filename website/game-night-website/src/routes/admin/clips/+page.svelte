<script lang="ts">
	import { enhance } from '$app/forms';
	import { copy } from '#lib/copy.ts';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import DeleteForm from '#lib/components/admin/DeleteForm.svelte';
	import Field from '#lib/components/admin/Field.svelte';
	import FormStatus from '#lib/components/admin/FormStatus.svelte';
	import SubmitButton from '#lib/components/admin/SubmitButton.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{copy.admin.clips} · {copy.admin.title} · {copy.site.name}</title>
</svelte:head>

<PageHeader
	title={copy.admin.clips}
	intro="Fix a clip's label or remove it from the site. New clips come in through Discord."
/>
<FormStatus />

{#if data.clips.length === 0}
	<p class="cutout p-5 text-ink-2">{copy.clips.empty}</p>
{/if}

<ul class="flex flex-col gap-3">
	{#each data.clips as c (c.id)}
		<li class="cutout-sm p-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div>
					<a
						href="https://www.youtube.com/watch?v={c.video_id}"
						target="_blank"
						rel="noopener noreferrer nofollow"
						class="font-bold text-ink">{c.title}</a
					>
					<span class="text-sm text-ink-2">
						· {c.game_name ?? copy.clips.noGame} · {c.uploader}
					</span>
				</div>
				<DeleteForm id={c.id} label={c.title} note="The video stays on YouTube." />
			</div>
			<details class="mt-2">
				<summary class="cursor-pointer text-sm font-semibold text-ink-2">{copy.admin.edit}</summary>
				<form method="POST" action="?/update" use:enhance class="mt-3 flex flex-col gap-3">
					<input type="hidden" name="id" value={c.id} />
					<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<Field
							label="Title"
							name="title"
							value={c.title}
							required
							maxlength={200}
							class="sm:col-span-2"
						/>
						<Field
							label="Game"
							name="game_name"
							value={c.game_name}
							options={data.gameNames}
							maxlength={200}
							hint="Pick from the rotation or type any name. Blank means no specific game."
						/>
						<Field label="Uploader" name="uploader" value={c.uploader} required maxlength={100} />
					</div>
					<SubmitButton>{copy.admin.save}</SubmitButton>
				</form>
			</details>
		</li>
	{/each}
</ul>
