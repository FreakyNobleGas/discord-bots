import logging
from datetime import datetime

import discord
from discord import app_commands
from discord.ext import commands

from bot import database, youtube
from bot.locale import t
from bot.utils.autocomplete import rotation_game_autocomplete
from bot.utils.links import with_site_link

logger = logging.getLogger(__name__)

# A Discord dropdown holds 25 options; one is "No specific game".
_GAMES_PER_PAGE = 24
_NO_GAME = "none"


async def _save_clip(
    guild_id: int,
    video_id: str,
    game_id: int | None,
    game_name: str | None,
    uploader: str,
    shared_at: datetime,
) -> str:
    """Look the video up, store it, and return the line to show in Discord."""
    url = youtube.watch_url(video_id)
    try:
        video = await youtube.fetch_video(video_id)
    except youtube.VideoUnavailable:
        return t("clip_unavailable", url=url)
    except youtube.YouTubeError:
        return t("clip_youtube_error", url=url)

    clip_id = await database.add_clip(
        guild_id=guild_id,
        game_id=game_id,
        game_name=game_name,
        video_id=video_id,
        uploader=uploader,
        shared_at=shared_at,
        **video,
    )
    title = discord.utils.escape_markdown(video["title"])
    if clip_id is None:
        return t("clip_already_saved", title=title, url=url)
    game = discord.utils.escape_markdown(game_name or t("clip_no_game"))
    return t("clip_saved", title=title, game=game, url=url)


def _reply(content: str) -> dict:
    # Titles come from YouTube, so never let one ping @everyone.
    return with_site_link(
        "/clips",
        "clips_link_label",
        content=content[:2000],
        allowed_mentions=discord.AllowedMentions.none(),
    )


class PickGameView(discord.ui.View):
    """Asks which game the clips in a right-clicked message are from."""

    def __init__(self, games: list[dict], video_ids: list[str], message: discord.Message):
        super().__init__(timeout=300)
        self.games = games
        self.video_ids = video_ids
        self.message = message
        self.page = 0
        self._build()

    def _build(self):
        self.clear_items()
        start = self.page * _GAMES_PER_PAGE
        select = discord.ui.Select(
            placeholder=t("clip_pick_placeholder"),
            options=[
                discord.SelectOption(label=g["name"][:100], value=str(g["id"]))
                for g in self.games[start:start + _GAMES_PER_PAGE]
            ]
            + [discord.SelectOption(label=t("clip_no_game"), value=_NO_GAME)],
        )
        select.callback = self._picked
        self.select = select
        self.add_item(select)

        if len(self.games) > _GAMES_PER_PAGE:
            last_page = (len(self.games) - 1) // _GAMES_PER_PAGE
            self._add_page_button("clip_pick_previous", -1, disabled=self.page == 0)
            self._add_page_button("clip_pick_next", 1, disabled=self.page == last_page)

    def _add_page_button(self, label_key: str, step: int, disabled: bool):
        async def turn(interaction: discord.Interaction):
            self.page += step
            self._build()
            await interaction.response.edit_message(view=self)

        button = discord.ui.Button(label=t(label_key), disabled=disabled)
        button.callback = turn
        self.add_item(button)

    async def _picked(self, interaction: discord.Interaction):
        self.stop()
        await interaction.response.edit_message(content=t("clip_saving"), view=None)
        choice = self.select.values[0]
        game = next((g for g in self.games if str(g["id"]) == choice), None)
        lines = [
            await _save_clip(
                guild_id=interaction.guild_id,
                video_id=video_id,
                game_id=game["id"] if game else None,
                game_name=game["name"] if game else None,
                uploader=self.message.author.name,
                shared_at=self.message.created_at,
            )
            for video_id in self.video_ids
        ]
        await interaction.edit_original_response(**_reply("\n".join(lines)))


class ClipsCog(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        # Context menus can't be declared with a decorator inside a cog. Discord sends the
        # clicked message's text along, so this needs no Message Content intent.
        self._menu = app_commands.ContextMenu(name="Save clip", callback=self.save_clip)
        bot.tree.add_command(self._menu)

    async def cog_unload(self):
        self.bot.tree.remove_command(self._menu.name, type=self._menu.type)

    @app_commands.command(name="add-clip", description="Save a YouTube clip to the website")
    @app_commands.describe(
        link="The YouTube link (unlisted is fine)",
        game="The game it's from. Pick from the list, or type any name",
    )
    @app_commands.autocomplete(game=rotation_game_autocomplete)
    async def add_clip(
        self,
        interaction: discord.Interaction,
        link: str,
        game: app_commands.Range[str, 1, 200],
    ):
        await interaction.response.defer()
        video_ids = youtube.extract_video_ids(link)
        if not video_ids:
            await interaction.followup.send(t("clip_no_link"))
            return

        # A picked game arrives as its id; anything else is a name typed by hand.
        # (Up to 9 digits, so a typed number can't overflow the INTEGER column.)
        is_id = game.isdecimal() and len(game) <= 9
        target = await database.get_game_by_id(interaction.guild_id, int(game)) if is_id else None
        if target is None:
            target = await database.get_game_by_name(interaction.guild_id, game)

        line = await _save_clip(
            guild_id=interaction.guild_id,
            video_id=video_ids[0],
            game_id=target["id"] if target else None,
            game_name=target["name"] if target else game.strip(),
            uploader=interaction.user.name,
            shared_at=interaction.created_at,
        )
        await interaction.followup.send(**_reply(line))

    async def save_clip(self, interaction: discord.Interaction, message: discord.Message):
        await interaction.response.defer(ephemeral=True)
        video_ids = youtube.extract_video_ids(message.content)
        if not video_ids:
            await interaction.followup.send(t("clip_no_link"), ephemeral=True)
            return
        # Most recently played first, so tonight's game is at the top.
        games = await database.get_game_stats(interaction.guild_id)
        await interaction.followup.send(
            t("clip_pick_prompt"),
            view=PickGameView(games, video_ids, message),
            ephemeral=True,
        )


async def setup(bot: commands.Bot):
    await bot.add_cog(ClipsCog(bot))
