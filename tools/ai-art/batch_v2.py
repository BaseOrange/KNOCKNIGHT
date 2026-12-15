#!/usr/bin/env python3
"""Batch-generate NPC portraits + zone illustrations with SenseNova."""
import json
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "tools" / "ai-art" / "raw"
GEN = ROOT / "tools" / "ai-art" / "gen_sensenova.py"
RAW.mkdir(parents=True, exist_ok=True)

STYLE = (
    "Dark folk-horror illustration, 1970s Eastern European printmaking meets gouache, "
    "limited palette of soot black, bone grey, dried-blood red and one warm sodium-lamp highlight, "
    "heavy chiaroscuro, deep crushed blacks, film grain, hand-printed paper texture, matte finish, "
    "cinematic low-key lighting, oppressive stillness, muted desaturated. "
    "No text, no letters, no logo, no signature."
)

WIDE = " Wide 16:9 cinematic composition."
PORTRAIT_HINT = (
    " Wide 5:4 character illustration, full figure visible from head to shoes, centered, "
    "standing still in a cramped dim apartment corridor at night outside a chained door, facing the viewer, "
    "peeling green walls, one weak warm sodium lamp overhead, cold shadows."
)

CHARACTERS = {
    "schoolgirl": "A frightened Chinese female college student in her early twenties, pale cardigan over a white dress, hugging a canvas book bag to her chest, messy bun, tired eyes.",
    "schoolboy": "A tall Chinese male high-school student, dark zip hoodie over a school tracksuit, backpack strap over one shoulder, restless posture, bruised knuckles.",
    "delivery": "A tired Chinese food delivery rider, black rain jacket with reflective strips, thermal delivery backpack, helmet under one arm, wet hair, holding a phone.",
    "guard": "A stern middle-aged Chinese night-shift security guard, dark navy uniform, peaked cap, ID lanyard, flashlight clipped to belt, hands behind his back.",
    "nurse": "A calm Chinese nurse in pale scrubs under a white coat, cloth face mask pulled under her chin, hair tied back, holding a small medical bag, a faint stain on the sleeve.",
    "cook": "A weary middle-aged Chinese canteen cook, flour-dusted apron, hairnet, carrying a cloth bag, holding a towel, kind but tired face.",
    "worker": "A dusty Chinese construction worker in a worn canvas work jacket, tool belt, holding a short crowbar, mud-streaked boots, silent stare.",
    "oldman": "An elderly Chinese retired teacher, stooped back, worn cardigan and patched trousers, one hand on a wooden walking stick, pale eyes.",
    "kid": "A small Chinese child around seven years old, oversized adult coat dragging to the knees, holding a small worn toy rabbit, blank expression.",
    "believer": "A pale Chinese cult believer in a plain grey robe, hands folded calmly in front, hair shaved close, serene uncanny smile, eyes too dark.",
    "couple": "A tearful Chinese woman in her twenties standing alone in a dark corridor, holding a torn men's jacket, looking back toward the stairs.",
    "landlord": "A middle-aged Chinese building landlord in a puffy jacket, a ring of keys in one hand, a thermos in the other, impatient scowl, stubble.",
}

ZONES = {
    "zone-face": "Extreme close-up of a stranger's face pressed close to the narrow gap of a chained wooden door at night, lit from below by weak warm sodium light, upper half of the face in deep shadow, only cheekbones and mouth catching light, eyes barely visible as dark hollows, weathered skin texture, utterly neutral expression, unsettling calm.",
    "zone-hand": "A hand pressed flat against a door's wire-mesh window from outside, backlit by a dim warm bulb, fingers spread, dirty nails, condensation on the mesh, the rest of the corridor black.",
    "zone-feet": "Low angle at a door threshold at night, a pair of feet standing outside on cold concrete floor, worn leather shoes, motionless, a thin line of warm light across the threshold, dust, deep shadows.",
    "zone-body": "A figure standing motionless outside a narrow door gap, seen from the doorway at night, tattered long coat, one arm in shadow, a dark red wound on the wrist, dirty shirt, full body from head to knees visible.",
    "zone-hall-empty": "A long dim apartment corridor at night, a single hanging bulb halfway down, peeling green paint, four closed doors, no people, deep perspective, dust, cold shadows mixing with warm light.",
    "zone-hall-figure": "The same long dim apartment corridor at night, a human silhouette standing far at the end, motionless, too far to make out, a single hanging bulb between viewer and figure, peeling green walls, deep shadow.",
}

WIDES = {
    "dawn": "Morning light coming through an open apartment door, empty landing outside, dust in the sunbeam, the inside of the room still dark, a wooden chair pushed against the wall, cold blue shadow against warm sunlight, quiet.",
    "workshop": "A cramped improvised workshop inside a dark apartment, workbench with hand tools, a radio, a bare bulb, cans and jars on shelves, a folding cot, a single warm light source, everything worn and repaired many times, dark empty space on the right for interface panels.",
    "over": "A dark apartment doorway at dawn after a violent night, the door chained shut from inside, dark red tracks on the floor, empty landing beyond, a single hanging bulb swinging, dust in the air, quiet dread.",
}


def task(name, prompt, size):
    raw = RAW / f"{name}.png"
    if raw.exists() and raw.stat().st_size > 10000:
        return name, "cached"
    for attempt in range(4):
        try:
            r = subprocess.run(
                [sys.executable, str(GEN), prompt, str(raw), size],
                capture_output=True, text=True, timeout=420,
            )
            if r.returncode == 0 and raw.exists() and raw.stat().st_size > 10000:
                return name, f"ok {r.stdout.strip().splitlines()[-1]}"
            err = (r.stdout + "\n" + r.stderr).strip().splitlines()
            last = err[-1] if err else "unknown"
        except Exception as e:
            last = str(e)
        time.sleep(2 + attempt * 3)
    return name, f"FAILED {last}"


def main():
    jobs = []
    for cid, desc in CHARACTERS.items():
        jobs.append((f"npc-{cid}", desc + PORTRAIT_HINT + " " + STYLE, "1280x1024"))
    for zid, desc in ZONES.items():
        jobs.append((zid, desc + " 5:4 composition. " + STYLE, "1280x1024"))
    for wid, desc in WIDES.items():
        jobs.append((wid, desc + WIDE + " " + STYLE, "1536x864"))

    results = []
    with ThreadPoolExecutor(max_workers=3) as ex:
        futs = [ex.submit(task, *j) for j in jobs]
        for fut in as_completed(futs):
            name, status = fut.result()
            results.append((name, status))
            print(f"{name}: {status}", flush=True)
    bad = [r for r in results if r[1].startswith("FAILED")]
    print(f"\nDONE {len(results) - len(bad)}/{len(results)}")
    if bad:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
