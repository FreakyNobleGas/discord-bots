import { adminAction, found } from '#lib/server/admin/actions.ts';
import { clipForm, idForm, parseForm } from '#lib/server/admin/forms.ts';
import { deleteClip, updateClip } from '#lib/server/db/admin.ts';
import { DEFAULT_GUILD_ID, getDataSource } from '#lib/server/data/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const source = getDataSource();
	const [games, clips] = await Promise.all([
		source.getGames(DEFAULT_GUILD_ID),
		source.getClips(DEFAULT_GUILD_ID)
	]);
	return { clips, gameNames: [...new Set(games.map((g) => g.name))] };
};

export const actions: Actions = {
	update: adminAction(async ({ form, guild }) => {
		const { id } = parseForm(idForm, form);
		const f = parseForm(clipForm, form);
		found(await updateClip(guild, id, f), 'Clip');
		return `Saved ${f.title}.`;
	}),
	delete: adminAction(async ({ form, guild }) => {
		const { id } = parseForm(idForm, form);
		found(await deleteClip(guild, id), 'Clip');
		return 'Clip deleted.';
	})
};
