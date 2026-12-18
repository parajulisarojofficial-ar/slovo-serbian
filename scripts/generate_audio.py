#!/usr/bin/env python3
"""
Idempotent batch MP3 generator for Slovo Serbian curriculum JSON files.

Scans src/data/units/*.json, extracts every unique (audio_key, voice, cyrillic_text)
from lesson items (including speak_target and sound_trap.options), and synthesizes:
  - public/audio/{audio_key}_normal.mp3  (1.0x speed)
  - public/audio/{audio_key}_slow.mp3    (0.78x for Chirp 3: HD, -30% for Edge)

Default engine: Google Cloud Text-to-Speech Chirp 3: HD (language_code="sr-RS")
  - male   -> sr-RS-Chirp3-HD-Charon
  - female -> sr-RS-Chirp3-HD-Aoede

Optional fallback engine: Microsoft Edge TTS (--engine edge)
  - male   -> sr-RS-NicholasNeural
  - female -> sr-RS-SophieNeural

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
    "chirp3": {
        "male": "sr-RS-Chirp3-HD-Charon",
        "female": "sr-RS-Chirp3-HD-Aoede",
    },
    "edge": {
        "male": "sr-RS-NicholasNeural",
        "female": "sr-RS-SophieNeural",
    },
}

CHIRP3_RATES = {
    "normal": 1.0,
    "slow": 0.78,
}

EDGE_RATES = {
    "normal": "+0%",
    "slow": "-30%",
}

SAMPLE_AUDIO_KEY = "a0_u01_01_mama"
MAX_RETRIES = 3
CONCURRENCY_LIMIT = 4


def format_chirp3_text(text: str) -> str:
    """Use clean plaintext; append '.' if missing terminal punctuation for natural falling intonation."""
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
    """Return a deduplicated, sorted list of (audio_key, voice_id, cyrillic_text)."""
    entries: Dict[str, Tuple[str, str]] = {}

    json_files = sorted(units_dir.glob("*.json"))
    if unit_filter:
        json_files = [p for p in json_files if p.stem.upper() == unit_filter.upper()]
        if not json_files:
            raise FileNotFoundError(
                f"Unit file '{unit_filter}.json' not found in {units_dir}"
            )

    for json_path in json_files:
        with json_path.open("r", encoding="utf-8") as f:
            unit = json.load(f)

        for item in unit.get("items", []):
            voice_key = item.get("voice", "female")
            voice_id = voice_map.get(voice_key, voice_map["female"])

            speak_target = item.get("speak_target")
            cyrillic_text = (
                speak_target["cyrillic"]
                if speak_target and speak_target.get("cyrillic")
                else item["text"]["cyrillic"]
            ).strip()

            audio_key = item["audio_key"].strip()
            if audio_key and cyrillic_text:
                entries[audio_key] = (voice_id, cyrillic_text)

            sound_trap = item.get("sound_trap")
            if sound_trap:
                for opt in sound_trap.get("options", []):
                    opt_key = opt.get("audio_key", "").strip()
                    opt_text = opt.get("cyrillic", "").strip()
                    if opt_key and opt_text and opt_key not in entries:
                        entries[opt_key] = (voice_id, opt_text)

    result = [(k, v[0], v[1]) for k, v in sorted(entries.items())]
    if sample_only:
        result = [entry for entry in result if entry[0] == SAMPLE_AUDIO_KEY]
        if not result:
            raise RuntimeError(
                f"Sample audio key '{SAMPLE_AUDIO_KEY}' was not found in {units_dir}"
            )
    return result


def build_chirp3_client():
    """Initialize Google Cloud TextToSpeechClient with clear credential diagnostics."""
    try:
        import google.auth
        from google.auth.exceptions import DefaultCredentialsError
        from google.cloud import texttospeech
    except ImportError as exc:
        raise RuntimeError(
            "google-cloud-texttospeech is not installed. Run: pip install -r scripts/requirements.txt"
        ) from exc

    cred_path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if cred_path and not Path(cred_path).is_file():
        raise RuntimeError(
            f"GOOGLE_APPLICATION_CREDENTIALS points to a missing file: {cred_path}"
        )

    try:
        google.auth.default()
    except DefaultCredentialsError as exc:
        raise RuntimeError(
            "Google Cloud credentials not found. Set GOOGLE_APPLICATION_CREDENTIALS to your "
            "service account JSON path or run `gcloud auth application-default login`."
        ) from exc

    return texttospeech, texttospeech.TextToSpeechClient()


def synthesize_chirp3_sync(
    tts_mod,
    client,
    text: str,
    voice_id: str,
    speaking_rate: float,
    out_path: Path,
) -> None:
    """Synthesize a single MP3 via Google Cloud Chirp 3: HD."""
    synthesis_input = tts_mod.SynthesisInput(text=format_chirp3_text(text))
    voice = tts_mod.VoiceSelectionParams(
        language_code="sr-RS",
        name=voice_id,
    )
    audio_config = tts_mod.AudioConfig(
        audio_encoding=tts_mod.AudioEncoding.MP3,
        speaking_rate=speaking_rate,
    )

    response = client.synthesize_speech(
        input=synthesis_input,
        voice=voice,
        audio_config=audio_config,
    )

    tmp_path = out_path.with_suffix(".mp3.tmp")
    tmp_path.write_bytes(response.audio_content)
    if not tmp_path.exists() or tmp_path.stat().st_size == 0:
        tmp_path.unlink(missing_ok=True)
        raise RuntimeError("Google Cloud TTS returned empty audio content.")
    tmp_path.replace(out_path)


def is_speaking_rate_rejection(exc: Exception) -> bool:
    """Detect whether the TTS API rejected speaking_rate on this voice/endpoint."""
    msg = str(exc).lower()
    return "speaking_rate" in msg or ("rate" in msg and "invalid" in msg)


def time_stretch_with_ffmpeg(normal_path: Path, slow_path: Path, rate: float = 0.78) -> None:
    """Fallback slow MP3 creation preserving pitch via ffmpeg atempo."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError(
            "ffmpeg is required for the speaking_rate fallback but was not found on PATH."
        )

    tmp_path = slow_path.with_suffix(".mp3.tmp")
    proc = subprocess.run(
        [
            ffmpeg_bin,
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(normal_path),
            "-filter:a",
            f"atempo={rate}",
            "-y",
            str(tmp_path),
        ],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0 or not tmp_path.exists() or tmp_path.stat().st_size == 0:
        tmp_path.unlink(missing_ok=True)
        raise RuntimeError(f"ffmpeg atempo failed: {proc.stderr.strip()}")
    tmp_path.replace(slow_path)


async def run_with_retries(label: str, fn) -> str:
    """Execute async callable fn() with exponential backoff; returns 'generated' or 'failed'."""
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            await fn()
            return "generated"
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
                return "failed"
    return "failed"


async def process_chirp3_entry(
    semaphore: asyncio.Semaphore,
    tts_mod,
    client,
    audio_key: str,
    voice_id: str,
    text: str,
    audio_dir: Path,
    force: bool,
    dry_run: bool,
) -> List[str]:
    """Generate normal (1.0) then slow (0.78) MP3 for one entry with ffmpeg fallback."""
    normal_path = audio_dir / f"{audio_key}_normal.mp3"
    slow_path = audio_dir / f"{audio_key}_slow.mp3"
    spoken_text = format_chirp3_text(text)

    if dry_run:
        statuses: List[str] = []
        for speed_label, out_path in (("normal", normal_path), ("slow", slow_path)):
            rate = CHIRP3_RATES[speed_label]
            cached = not force and out_path.exists() and out_path.stat().st_size > 0
            tag = "DRY-RUN (cached; use --force)" if cached else "DRY-RUN"
            print(
                f"[{tag}] {out_path.name} <- ({voice_id}, rate={rate}) '{spoken_text}'"
            )
            statuses.append("skipped" if cached else "generated")
        return statuses

    statuses = []
    async with semaphore:
        # 1. Normal speed (1.0)
        if not force and normal_path.exists() and normal_path.stat().st_size > 0:
            statuses.append("skipped")
        else:
            async def gen_normal() -> None:
                await asyncio.to_thread(
                    synthesize_chirp3_sync,
                    tts_mod,
                    client,
                    text,
                    voice_id,
                    CHIRP3_RATES["normal"],
                    normal_path,
                )
                print(f"[OK] {normal_path.name} ({normal_path.stat().st_size} bytes)")

            statuses.append(await run_with_retries(normal_path.name, gen_normal))

        # 2. Slow speed (0.78, with automatic normal + ffmpeg atempo fallback if API rejects speaking_rate)
        if not force and slow_path.exists() and slow_path.stat().st_size > 0:
            statuses.append("skipped")
        else:
            async def gen_slow() -> None:
                try:
                    await asyncio.to_thread(
                        synthesize_chirp3_sync,
                        tts_mod,
                        client,
                        text,
                        voice_id,
                        CHIRP3_RATES["slow"],
                        slow_path,
                    )
                    print(f"[OK] {slow_path.name} ({slow_path.stat().st_size} bytes)")
                except Exception as exc:
                    if not is_speaking_rate_rejection(exc):
                        raise
                    if not normal_path.exists() or normal_path.stat().st_size == 0:
                        await asyncio.to_thread(
                            synthesize_chirp3_sync,
                            tts_mod,
                            client,
                            text,
                            voice_id,
                            CHIRP3_RATES["normal"],
                            normal_path,
                        )
                    await asyncio.to_thread(
                        time_stretch_with_ffmpeg,
                        normal_path,
                        slow_path,
                        CHIRP3_RATES["slow"],
                    )
                    print(
                        f"[OK] {slow_path.name} ({slow_path.stat().st_size} bytes, ffmpeg atempo={CHIRP3_RATES['slow']})"
                    )

            statuses.append(await run_with_retries(slow_path.name, gen_slow))

    return statuses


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
    """Generate normal (+0%) and slow (-30%) MP3 via optional edge-tts fallback."""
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

            statuses.append(await run_with_retries(out_path.name, gen_edge))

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

    tts_mod = None
    tts_client = None
    edge_tts_mod = None

    if not dry_run:
        if engine == "chirp3":
            tts_mod, tts_client = build_chirp3_client()
        else:
            try:
                import edge_tts as _edge_tts
            except ImportError as exc:
                raise RuntimeError(
                    "edge-tts is not installed. Run: pip install -r scripts/requirements.txt"
                ) from exc
            edge_tts_mod = _edge_tts

    semaphore = asyncio.Semaphore(CONCURRENCY_LIMIT)
    if engine == "chirp3":
        tasks = [
            process_chirp3_entry(
                semaphore=semaphore,
                tts_mod=tts_mod,
                client=tts_client,
                audio_key=audio_key,
                voice_id=voice_id,
                text=text,
                audio_dir=audio_dir,
                force=force,
                dry_run=dry_run,
            )
            for audio_key, voice_id, text in entries
        ]
    else:
        tasks = [
            process_edge_entry(
                semaphore=semaphore,
                edge_tts_mod=edge_tts_mod,
                audio_key=audio_key,
                voice_id=voice_id,
                text=text,
                audio_dir=audio_dir,
                force=force,
                dry_run=dry_run,
            )
            for audio_key, voice_id, text in entries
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
        description="Generate 1.0x and slow Serbian MP3 audio files using Google Cloud Chirp 3: HD (default) or edge-tts."
    )
    parser.add_argument(
        "--engine",
        choices=["chirp3", "edge"],
        default="chirp3",
        help="TTS engine to use (default: chirp3).",
    )
    parser.add_argument(
        "--male-voice",
        type=str,
        default=None,
        help="Override male voice ID (default for chirp3: sr-RS-Chirp3-HD-Charon).",
    )
    parser.add_argument(
        "--female-voice",
        type=str,
        default=None,
        help="Override female voice ID (default for chirp3: sr-RS-Chirp3-HD-Aoede).",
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
        help=f"Generate only 2 sample MP3s ({SAMPLE_AUDIO_KEY}_normal.mp3 & _slow.mp3).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing non-empty MP3 files.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview all target MP3 files without network calls or credentials.",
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
