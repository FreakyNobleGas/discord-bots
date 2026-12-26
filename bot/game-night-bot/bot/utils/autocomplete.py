import discord
from discord import app_commands

from bot import database


async def rotation_game_autocomplete(
    interaction: discord.Interaction, current: str
) -> list[app_commands.Choice[str]]:
    """Games in the rotation, by name. The choice's value is the game id."""
    try:
        games = await database.search_games(interaction.guild_id, current)
    except Exception:
        games = []
    return [
        app_commands.Choice(name=g["name"][:100], value=str(g["id"]))
        for g in games
    ]
