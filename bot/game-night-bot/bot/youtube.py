import logging
import re
from datetime import datetime

import httpx

from bot import config

logger = logging.getLogger(__name__)

_VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"
_OEMBED_URL = "https://www.youtube.com/oembed"

# The site embeds these ids, so only accept links whose host really is YouTube.
_LINK = re.compile(
    r"(?:https?://|(?<![\w./@-]))(?:www\.|m\.|music\.)?"
    r"(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:watch\?(?:[^\s#<>]*&)?v=|(?:shorts|live|embed)/))"
    r"([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])",
    re.IGNORECASE,
)
_DURATION = re.compile(r"P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?")

_http: httpx.AsyncClient | None = None


class VideoUnavailable(Exception):
    """The video is private, deleted, or never existed."""


class YouTubeError(Exception):
    """YouTube couldn't be reached or gave an unexpected answer."""


def _client() -> httpx.AsyncClient:
    global _http
    if _http is None or _http.is_closed:
        _http = httpx.AsyncClient(timeout=10.0)
    return _http


async def close() -> None:
    global _http
    if _http is not None:
        await _http.aclose()
        _http = None


def watch_url(video_id: str) -> str:
    return f"https://youtu.be/{video_id}"


def extract_video_ids(text: str) -> list[str]:
    """Every distinct YouTube video id linked in `text`, in order."""
    return list(dict.fromkeys(_LINK.findall(text)))


def parse_duration(value: str | None) -> int | None:
    """ISO 8601 duration to seconds. None when missing or zero (live streams)."""
    match = _DURATION.fullmatch(value or "")
    if not match:
        return None
    days, hours, minutes, seconds = (int(g or 0) for g in match.groups())
    return ((days * 24 + hours) * 60 + minutes) * 60 + seconds or None


async def fetch_video(video_id: str) -> dict:
    """Title, plus length and upload date when YOUTUBE_API_KEY is set.

    Raises VideoUnavailable or YouTubeError.
    """
    try:
        if config.YOUTUBE_API_KEY:
            return await _fetch_from_api(video_id)
        return await _fetch_from_oembed(video_id)
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        logger.error("YouTube lookup for %s failed: %s", video_id, exc)
        raise YouTubeError from exc


async def _fetch_from_api(video_id: str) -> dict:
    response = await _client().get(
        _VIDEOS_URL,
        params={"part": "snippet,contentDetails", "id": video_id},
        # In a header, not the URL, so the key can't end up in logged errors.
        headers={"X-goog-api-key": config.YOUTUBE_API_KEY},
    )
    response.raise_for_status()
    items = response.json().get("items") or []
    if not items:
        raise VideoUnavailable(video_id)
    snippet = items[0]["snippet"]
    return {
        "title": snippet["title"],
        "duration_seconds": parse_duration(items[0].get("contentDetails", {}).get("duration")),
        "uploaded_at": datetime.fromisoformat(snippet["publishedAt"]),
    }


async def _fetch_from_oembed(video_id: str) -> dict:
    response = await _client().get(
        _OEMBED_URL,
        params={"url": f"https://www.youtube.com/watch?v={video_id}", "format": "json"},
    )
    # 401/403: private or embedding off. 400/404: no such video.
    if response.status_code in (400, 401, 403, 404):
        raise VideoUnavailable(video_id)
    response.raise_for_status()
    return {"title": response.json()["title"], "duration_seconds": None, "uploaded_at": None}
