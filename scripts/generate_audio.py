#!/usr/bin/env python3
"""
Idempotent batch MP3 generator for Slovo Serbian curriculum JSON files.

Default engine: ElevenLabs (eleven_v3, language_code='sr') + local ffmpeg slowdown:
  - Generates ONLY public/audio/{audio_key}_normal.mp3 via ElevenLabs (1 API call/item),
    padded with 120ms leading silence so opening consonants are never clipped.
  - Generates public/audio/{audio_key}_slow.mp3 locally for free via ffmpeg
    (atempo=0.78, adelay=120|120), preserving pitch and saving 50% of credits.
  - Default voices (resolved via GET /v1/voices):
      female -> Alice (override via --female-voice)
      male   -> Brian (override via --male-voice)

Optional fallback engine: Microsoft Edge TTS (--engine edge)
  - female -> sr-RS-SophieNeural
  - male   -> sr-RS-NicholasNeural

Usage:
  python3 scripts/generate_audio.py --dry-run
  python3 scripts/generate_audio.py --sample --force
  python3 scripts/generate_audio.py --force
  python3 scripts/generate_audio.py --unit A0-U01 --force
  python3 scripts/generate_audio.py --engine edge --force
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Tuple

DEFAULT_VOICES = {
    "elevenlabs": {
        "male": "Brian",
        "female": "Alice",
    },
    "edge": {
        "male": "sr-RS-NicholasNeural",
        "female": "sr-RS-SophieNeural",
    },
}

EDGE_RATES = {
    "normal": "+0%",
    "slow": "-30%",
}

ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1"
ELEVENLABS_MODEL_ID = "eleven_v3"
ELEVENLABS_LANGUAGE_CODE = "sr"
ELEVENLABS_OUTPUT_FORMAT = "mp3_44100_128"
ELEVENLABS_VOICE_SETTINGS = {
    "stability": 1.0,
}
ELEVENLABS_PREMADE_VOICE_IDS = {
    "alice": "Xb7hH8MSUJpSbSDYk0k2",
    "brian": "nPczCjzI2devNBz1zQrb",
}
ELEVENLABS_CONCURRENCY = 2
EDGE_CONCURRENCY = 4

SAMPLE_AUDIO_KEY = "a0_u01_01_mama"
MAX_RETRIES = 3

# Per-key prompt overrides where Serbian Latin prevents Russianized Cyrillic reads in eleven_v3.
TTS_TEXT_OVERRIDES = {
    "a0_u01_l07_evropa": "Evropa",
}


def format_serbian_text(text: str) -> str:
    """Append '.' to bare Serbian words lacking terminal punctuation for natural falling intonation."""
    cleaned = text.strip()
    if not cleaned:
        return cleaned
    if cleaned[-1] not in ".?!":
        return f"{cleaned}."
    return cleaned


def collect_audio_entries(
    units_dir: Path,
    voice_map: Dict[str, str],
    unit_filter: str | None = None,
    sample_only: bool = False,
) -> List[Tuple[str, str, str]]:
    """Return a deduplicated, sorted list of (audio_key, voice_label_or_id, cyrillic_text)."""
    entries: Dict[str, Tuple[str, str]] = {}

    json_files = sorted(units_dir.glob("*.json"))
    if unit_filter:
        json_files = [p for p in json_files if p.stem.upper() == unit_filter.upper()]
        if not json_files:
            raise FileNotFoundError(
                f"Unit file '{unit_filter}.json' not found in {units_dir}"
            )

    sound_trap_fallbacks: List[Tuple[str, str, str]] = []

    for json_path in json_files:
        with json_path.open("r", encoding="utf-8") as f:
            unit = json.load(f)

        for item in unit.get("items", []):
            voice_key = item.get("voice", "female")
            voice_name = voice_map.get(voice_key, voice_map["female"])

            letter = item.get("letter")
            if letter and letter.get("examples"):
                for ex in letter.get("examples", []):
                    ex_key = ex.get("audio_key", "").strip()
                    ex_text = ex.get("cyrillic", "").strip()
                    ex_voice_key = ex.get("voice", voice_key)
                    ex_voice_name = voice_map.get(ex_voice_key, voice_map["female"])
                    if ex_key and ex_text and ex_key not in entries:
                        entries[ex_key] = (ex_voice_name, ex_text)
            else:
                speak_target = item.get("speak_target")
                cyrillic_text = (
                    speak_target["cyrillic"]
                    if speak_target and speak_target.get("cyrillic")
                    else item["text"]["cyrillic"]
                ).strip()

                audio_key = item["audio_key"].strip()
                if audio_key and cyrillic_text and audio_key not in entries:
                    entries[audio_key] = (voice_name, cyrillic_text)

            sound_trap = item.get("sound_trap")
            if sound_trap:
                for opt in sound_trap.get("options", []):
                    opt_key = opt.get("audio_key", "").strip()
                    opt_text = opt.get("cyrillic", "").strip()
                    if opt_key and opt_text:
                        sound_trap_fallbacks.append((opt_key, voice_name, opt_text))

    for opt_key, voice_name, opt_text in sound_trap_fallbacks:
        if opt_key not in entries:
            entries[opt_key] = (voice_name, opt_text)

    result = [(k, v[0], v[1]) for k, v in sorted(entries.items())]
    if sample_only:
        result = [entry for entry in result if entry[0] == SAMPLE_AUDIO_KEY]
        if not result:
            raise RuntimeError(
                f"Sample audio key '{SAMPLE_AUDIO_KEY}' was not found in {units_dir}"
            )
    return result


def load_elevenlabs_api_key(repo_root: Path) -> str:
    """Read ELEVENLABS_API_KEY from environment or gitignored local .env."""
    env_val = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if env_val:
        return env_val

    env_path = repo_root / ".env"
    if env_path.is_file():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            if key.strip() == "ELEVENLABS_API_KEY":
                cleaned = val.strip().strip('"').strip("'")
                if cleaned:
                    return cleaned

    raise RuntimeError(
        "ELEVENLABS_API_KEY not found. Set it in your shell environment or local .env file."
    )


def resolve_elevenlabs_voices(
    requests_mod, api_key: str, requested_names: Dict[str, str]
) -> Dict[str, str]:
    """Fetch GET /v1/voices once (with premade voice_id fallback for TTS-only scoped keys)."""
    resp = requests_mod.get(
        f"{ELEVENLABS_BASE_URL}/voices",
        headers={"xi-api-key": api_key, "Accept": "application/json"},
        timeout=30,
    )
    if resp.status_code in (401, 403):
        print(
            "[INFO] ElevenLabs API key lacks voices_read; using premade/direct voice_id mapping.",
            file=sys.stderr,
        )
        fallback: Dict[str, str] = {}
        for role, target in requested_names.items():
            cleaned = target.strip()
            low = cleaned.lower()
            if low in ELEVENLABS_PREMADE_VOICE_IDS:
                fallback[target] = ELEVENLABS_PREMADE_VOICE_IDS[low]
            elif len(cleaned) >= 16 and cleaned.isalnum():
                fallback[target] = cleaned
            else:
                raise RuntimeError(
                    f"Cannot resolve ElevenLabs voice '{target}' ({role}) without voices_read permission."
                )
        return fallback

    if resp.status_code != 200:
        raise RuntimeError(
            f"ElevenLabs GET /v1/voices failed ({resp.status_code}): {resp.text[:300]}"
        )

    voices = resp.json().get("voices", [])
    resolved: Dict[str, str] = {}

    for role, target in requested_names.items():
        target_low = target.strip().lower()
        match = None
        for v in voices:
            vid = str(v.get("voice_id", "")).strip()
            vname = str(v.get("name", "")).strip()
            vname_low = vname.lower()
            if vid == target.strip() or vname_low == target_low:
                match = v
                break
        if match is None:
            for v in voices:
                vname_low = str(v.get("name", "")).strip().lower()
                if vname_low.startswith(f"{target_low} ") or vname_low.startswith(f"{target_low} -"):
                    match = v
                    break
        if match is None:
            available = ", ".join(str(v.get("name", "")) for v in voices[:15])
            raise RuntimeError(
                f"Could not find ElevenLabs voice '{target}' for '{role}'. Available sample: {available}"
            )
        resolved[target] = str(match["voice_id"])

    return resolved


def run_ffmpeg_filter(ffmpeg_bin: str, src_path: Path, out_path: Path, af_filter: str) -> None:
    """Apply an ffmpeg audio filter atomically to produce an MP3 file."""
    tmp_path = out_path.with_name(f"{out_path.stem}.tmp.mp3")
    proc = subprocess.run(
        [
            ffmpeg_bin,
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(src_path),
            "-filter:a",
            af_filter,
            "-c:a",
            "libmp3lame",
            "-q:a",
            "2",
            "-f",
            "mp3",
            str(tmp_path),
        ],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0 or not tmp_path.exists() or tmp_path.stat().st_size == 0:
        tmp_path.unlink(missing_ok=True)
        raise RuntimeError(f"ffmpeg failed ({af_filter}): {proc.stderr.strip()}")
    tmp_path.replace(out_path)


def synthesize_elevenlabs_sync(
    requests_mod,
    ffmpeg_bin: str,
    api_key: str,
    voice_id: str,
    text: str,
    normal_path: Path,
    slow_path: Path,
    need_normal: bool,
    need_slow: bool,
) -> None:
    """Call ElevenLabs TTS once for normal, pad 120ms silence, and derive slow locally via ffmpeg."""
    if need_normal:
        spoken_text = format_serbian_text(TTS_TEXT_OVERRIDES.get(normal_path.stem.removesuffix("_normal"), text))
        url = f"{ELEVENLABS_BASE_URL}/text-to-speech/{voice_id}"
        resp = requests_mod.post(
            url,
            params={"output_format": ELEVENLABS_OUTPUT_FORMAT},
            headers={
                "xi-api-key": api_key,
                "Content-Type": "application/json",
                "Accept": "audio/mpeg",
            },
            json={
                "text": spoken_text,
                "model_id": ELEVENLABS_MODEL_ID,
                "language_code": ELEVENLABS_LANGUAGE_CODE,
                "voice_settings": ELEVENLABS_VOICE_SETTINGS,
            },
            timeout=60,
        )
        if resp.status_code != 200 or not resp.content:
            raise RuntimeError(
                f"ElevenLabs TTS failed ({resp.status_code}): {resp.text[:300]}"
            )

        raw_tmp = normal_path.with_name(f"{normal_path.stem}_raw.tmp.mp3")
        raw_tmp.write_bytes(resp.content)
        try:
            run_ffmpeg_filter(ffmpeg_bin, raw_tmp, normal_path, "adelay=120|120")
            if need_slow:
                run_ffmpeg_filter(
                    ffmpeg_bin, raw_tmp, slow_path, "atempo=0.78,adelay=120|120"
                )
        finally:
            raw_tmp.unlink(missing_ok=True)
    elif need_slow:
        # Derive slow locally from existing normal_path with zero API credits spent
        run_ffmpeg_filter(ffmpeg_bin, normal_path, slow_path, "atempo=0.78")


async def run_with_retries(label: str, fn) -> bool:
    """Execute async callable fn() with exponential backoff; returns True on success."""
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            await fn()
            return True
        except Exception as exc:
            if attempt < MAX_RETRIES:
                backoff = 2 ** (attempt - 1)
                print(
                    f"[RETRY {attempt}/{MAX_RETRIES}] {label}: {exc} (waiting {backoff}s)",
                    file=sys.stderr,
                )
                await asyncio.sleep(backoff)
            else:
                print(
                    f"[FAIL] {label} after {MAX_RETRIES} attempts: {exc}",
                    file=sys.stderr,
                )
                return False
    return False


async def process_elevenlabs_entry(
    semaphore: asyncio.Semaphore,
    requests_mod,
    ffmpeg_bin: str | None,
    api_key: str | None,
    voice_id_map: Dict[str, str],
    audio_key: str,
    voice_name: str,
    text: str,
    audio_dir: Path,
    force: bool,
    dry_run: bool,
) -> List[str]:
    """Generate _normal.mp3 (ElevenLabs + 120ms pad) and _slow.mp3 (ffmpeg atempo=0.78)."""
    normal_path = audio_dir / f"{audio_key}_normal.mp3"
    slow_path = audio_dir / f"{audio_key}_slow.mp3"
    spoken_text = format_serbian_text(text)

    has_normal = normal_path.exists() and normal_path.stat().st_size > 0
    has_slow = slow_path.exists() and slow_path.stat().st_size > 0
    need_normal = force or not has_normal
    need_slow = force or not has_slow

    if dry_run:
        statuses: List[str] = []
        n_tag = "DRY-RUN" if need_normal else "DRY-RUN (cached; use --force)"
        s_tag = "DRY-RUN" if need_slow else "DRY-RUN (cached; use --force)"
        print(
            f"[{n_tag}] {normal_path.name} <- (ElevenLabs:{voice_name}, {ELEVENLABS_MODEL_ID}, +120ms) '{spoken_text}'"
        )
        print(
            f"[{s_tag}] {slow_path.name} <- (ffmpeg atempo=0.78, +120ms from {normal_path.name})"
        )
        statuses.append("generated" if need_normal else "skipped")
        statuses.append("generated" if need_slow else "skipped")
        return statuses

    if not need_normal and not need_slow:
        return ["skipped", "skipped"]

    assert requests_mod is not None and ffmpeg_bin is not None and api_key is not None
    voice_id = voice_id_map[voice_name]

    async with semaphore:
        async def work() -> None:
            await asyncio.to_thread(
                synthesize_elevenlabs_sync,
                requests_mod,
                ffmpeg_bin,
                api_key,
                voice_id,
                text,
                normal_path,
                slow_path,
                need_normal,
                need_slow,
            )
            if need_normal:
                print(f"[OK] {normal_path.name} ({normal_path.stat().st_size} bytes)")
            if need_slow:
                print(
                    f"[OK] {slow_path.name} ({slow_path.stat().st_size} bytes, ffmpeg atempo=0.78)"
                )

        ok = await run_with_retries(audio_key, work)

    if not ok:
        return [
            "failed" if need_normal else "skipped",
            "failed" if need_slow else "skipped",
        ]

    return [
        "generated" if need_normal else "skipped",
        "generated" if need_slow else "skipped",
    ]


async def process_edge_entry(
    semaphore: asyncio.Semaphore,
    edge_tts_mod,
    audio_key: str,
    voice_id: str,
    text: str,
    audio_dir: Path,
    force: bool,
    dry_run: bool,
) -> List[str]:
    """Optional edge-tts fallback generating _normal.mp3 (+0%) and _slow.mp3 (-30%)."""
    statuses: List[str] = []
    for speed_label, rate in EDGE_RATES.items():
        out_path = audio_dir / f"{audio_key}_{speed_label}.mp3"
        cached = not force and out_path.exists() and out_path.stat().st_size > 0
        if dry_run:
            tag = "DRY-RUN (cached; use --force)" if cached else "DRY-RUN"
            print(f"[{tag}] {out_path.name} <- ({voice_id}, rate={rate}) '{text}'")
            statuses.append("skipped" if cached else "generated")
            continue
        if cached:
            statuses.append("skipped")
            continue

        async with semaphore:
            async def gen_edge(out_p: Path = out_path, r: str = rate) -> None:
                tmp_path = out_p.with_suffix(".mp3.tmp")
                communicate = edge_tts_mod.Communicate(text=text, voice=voice_id, rate=r)
                await communicate.save(str(tmp_path))
                if not tmp_path.exists() or tmp_path.stat().st_size == 0:
                    tmp_path.unlink(missing_ok=True)
                    raise RuntimeError("Generated file was empty.")
                tmp_path.replace(out_p)
                print(f"[OK] {out_p.name} ({out_p.stat().st_size} bytes)")

            ok = await run_with_retries(out_path.name, gen_edge)
            statuses.append("generated" if ok else "failed")

    return statuses


async def run_pipeline(
    engine: str,
    male_voice: str | None,
    female_voice: str | None,
    unit_filter: str | None,
    sample_only: bool,
    force: bool,
    dry_run: bool,
) -> int:
    repo_root = Path(__file__).resolve().parent.parent
    units_dir = repo_root / "src" / "data" / "units"
    audio_dir = repo_root / "public" / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)

    voice_map = {
        "male": male_voice or DEFAULT_VOICES[engine]["male"],
        "female": female_voice or DEFAULT_VOICES[engine]["female"],
    }

    entries = collect_audio_entries(units_dir, voice_map, unit_filter, sample_only)
    print(
        f"Engine: {engine} (male={voice_map['male']}, female={voice_map['female']})"
    )
    print(
        f"Discovered {len(entries)} unique audio entries "
        f"({len(entries) * 2} target MP3 files)."
    )

    requests_mod = None
    ffmpeg_bin = None
    api_key = None
    voice_id_map: Dict[str, str] = {}
    edge_tts_mod = None

    if not dry_run:
        if engine == "elevenlabs":
            try:
                import requests as _requests
            except ImportError as exc:
                raise RuntimeError(
                    "requests is not installed. Run: pip install -r scripts/requirements.txt"
                ) from exc
            requests_mod = _requests

            ffmpeg_bin = shutil.which("ffmpeg")
            if not ffmpeg_bin:
                raise RuntimeError(
                    "ffmpeg is required to pad _normal.mp3 (+120ms) and generate _slow.mp3 (atempo=0.78)."
                )

            api_key = load_elevenlabs_api_key(repo_root)
            voice_id_map = resolve_elevenlabs_voices(requests_mod, api_key, voice_map)
        else:
            try:
                import edge_tts as _edge_tts
            except ImportError as exc:
                raise RuntimeError(
                    "edge-tts is not installed. Run: pip install -r scripts/requirements.txt"
                ) from exc
            edge_tts_mod = _edge_tts

    if engine == "elevenlabs":
        semaphore = asyncio.Semaphore(ELEVENLABS_CONCURRENCY)
        tasks = [
            process_elevenlabs_entry(
                semaphore=semaphore,
                requests_mod=requests_mod,
                ffmpeg_bin=ffmpeg_bin,
                api_key=api_key,
                voice_id_map=voice_id_map,
                audio_key=audio_key,
                voice_name=voice_name,
                text=text,
                audio_dir=audio_dir,
                force=force,
                dry_run=dry_run,
            )
            for audio_key, voice_name, text in entries
        ]
    else:
        semaphore = asyncio.Semaphore(EDGE_CONCURRENCY)
        tasks = [
            process_edge_entry(
                semaphore=semaphore,
                edge_tts_mod=edge_tts_mod,
                audio_key=audio_key,
                voice_id=voice_name,
                text=text,
                audio_dir=audio_dir,
                force=force,
                dry_run=dry_run,
            )
            for audio_key, voice_name, text in entries
        ]

    nested_results = await asyncio.gather(*tasks)
    results = [status for pair in nested_results for status in pair]
    generated = results.count("generated")
    skipped = results.count("skipped")
    failed = results.count("failed")

    print("\n--- Audio Generation Summary ---")
    print(f"Engine            : {engine}")
    print(f"Total target MP3s : {len(results)}")
    print(f"Generated         : {generated}")
    print(f"Skipped (cached)  : {skipped}")
    print(f"Failed            : {failed}")

    return 1 if failed > 0 else 0


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate 1.0x and 0.78x Serbian MP3 audio files using ElevenLabs (default) + ffmpeg or edge-tts."
    )
    parser.add_argument(
        "--engine",
        choices=["elevenlabs", "edge"],
        default="elevenlabs",
        help="TTS engine to use (default: elevenlabs).",
    )
    parser.add_argument(
        "--male-voice",
        type=str,
        default=None,
        help="Override male voice name or ID (default for elevenlabs: Brian).",
    )
    parser.add_argument(
        "--female-voice",
        type=str,
        default=None,
        help="Override female voice name or ID (default for elevenlabs: Alice).",
    )
    parser.add_argument(
        "--unit",
        type=str,
        default=None,
        help="Optional unit ID to regenerate (e.g., A0-U01).",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help=f"Generate only 1 sample item ({SAMPLE_AUDIO_KEY}_normal.mp3 & _slow.mp3).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing non-empty MP3 files.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview all target MP3 files without network calls or API keys.",
    )
    args = parser.parse_args()

    try:
        exit_code = asyncio.run(
            run_pipeline(
                engine=args.engine,
                male_voice=args.male_voice,
                female_voice=args.female_voice,
                unit_filter=args.unit,
                sample_only=args.sample,
                force=args.force,
                dry_run=args.dry_run,
            )
        )
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)

    sys.exit(exit_code)


if __name__ == "__main__":
    main()
