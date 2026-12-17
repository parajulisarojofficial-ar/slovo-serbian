#!/usr/bin/env python3
"""
Idempotent batch MP3 generator for Slovo Serbian curriculum JSON files.

Scans src/data/units/*.json, extracts every unique (audio_key, voice, cyrillic_text)
from lesson items (including speak_target and sound_trap.options), and synthesizes:
  - public/audio/{audio_key}_normal.mp3  (rate="+0%")
  - public/audio/{audio_key}_slow.mp3    (rate="-30%")

Voices:
  - male   -> sr-RS-NicholasNeural
  - female -> sr-RS-SophieNeural

Usage:
  python3 scripts/generate_audio.py
  python3 scripts/generate_audio.py --unit A0-U01
  python3 scripts/generate_audio.py --force
  python3 scripts/generate_audio.py --dry-run
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Dict, List, Tuple

import edge_tts

VOICE_MAP = {
    "male": "sr-RS-NicholasNeural",
    "female": "sr-RS-SophieNeural",
}

SPEED_RATES = {
    "normal": "+0%",
    "slow": "-30%",
}

MAX_RETRIES = 3
CONCURRENCY_LIMIT = 4


def collect_audio_entries(
    units_dir: Path, unit_filter: str | None = None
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
            voice_id = VOICE_MAP.get(voice_key, VOICE_MAP["female"])

            # Use speak_target if present (e.g., anchor word for single letters),
            # otherwise fall back to main text.cyrillic.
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

    return [(k, v[0], v[1]) for k, v in sorted(entries.items())]


async def synthesize_one(
    semaphore: asyncio.Semaphore,
    audio_key: str,
    voice_id: str,
    text: str,
    speed_label: str,
    rate: str,
    out_path: Path,
    force: bool,
    dry_run: bool,
) -> str:
    """Generate a single MP3 file with retry/backoff. Returns 'generated' | 'skipped' | 'failed'."""
    if not force and out_path.exists() and out_path.stat().st_size > 0:
        return "skipped"

    if dry_run:
        print(f"[DRY-RUN] {out_path.name} <- ({voice_id}, {rate}) '{text}'")
        return "generated"

    async with semaphore:
        for attempt in range(1, MAX_RETRIES + 1):
            try:
                tmp_path = out_path.with_suffix(".mp3.tmp")
                communicate = edge_tts.Communicate(text=text, voice=voice_id, rate=rate)
                await communicate.save(str(tmp_path))

                if tmp_path.exists() and tmp_path.stat().st_size > 0:
                    tmp_path.replace(out_path)
                    print(f"[OK] {out_path.name} ({out_path.stat().st_size} bytes)")
                    return "generated"

                raise RuntimeError("Generated file was empty.")
            except Exception as exc:
                if attempt < MAX_RETRIES:
                    backoff = 2 ** (attempt - 1)
                    print(
                        f"[RETRY {attempt}/{MAX_RETRIES}] {out_path.name}: {exc} (waiting {backoff}s)",
                        file=sys.stderr,
                    )
                    await asyncio.sleep(backoff)
                else:
                    print(
                        f"[FAIL] {out_path.name} after {MAX_RETRIES} attempts: {exc}",
                        file=sys.stderr,
                    )
                    tmp_path = out_path.with_suffix(".mp3.tmp")
                    if tmp_path.exists():
                        tmp_path.unlink(missing_ok=True)
                    return "failed"
    return "failed"


async def run_pipeline(unit_filter: str | None, force: bool, dry_run: bool) -> int:
    repo_root = Path(__file__).resolve().parent.parent
    units_dir = repo_root / "src" / "data" / "units"
    audio_dir = repo_root / "public" / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)

    entries = collect_audio_entries(units_dir, unit_filter)
    print(
        f"Discovered {len(entries)} unique audio entries "
        f"({len(entries) * 2} target MP3 files)."
    )

    semaphore = asyncio.Semaphore(CONCURRENCY_LIMIT)
    tasks = []
    for audio_key, voice_id, text in entries:
        for speed_label, rate in SPEED_RATES.items():
            out_path = audio_dir / f"{audio_key}_{speed_label}.mp3"
            tasks.append(
                synthesize_one(
                    semaphore=semaphore,
                    audio_key=audio_key,
                    voice_id=voice_id,
                    text=text,
                    speed_label=speed_label,
                    rate=rate,
                    out_path=out_path,
                    force=force,
                    dry_run=dry_run,
                )
            )

    results = await asyncio.gather(*tasks)
    generated = results.count("generated")
    skipped = results.count("skipped")
    failed = results.count("failed")

    print("\n--- Audio Generation Summary ---")
    print(f"Total target MP3s : {len(results)}")
    print(f"Generated         : {generated}")
    print(f"Skipped (cached)  : {skipped}")
    print(f"Failed            : {failed}")

    return 1 if failed > 0 else 0


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate 1.0x and 0.7x Serbian MP3 audio files using edge-tts."
    )
    parser.add_argument(
        "--unit",
        type=str,
        default=None,
        help="Optional unit ID to regenerate (e.g., A0-U01).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing non-empty MP3 files.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="List all files that would be generated without calling edge-tts.",
    )
    args = parser.parse_args()
    exit_code = asyncio.run(run_pipeline(args.unit, args.force, args.dry_run))
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
