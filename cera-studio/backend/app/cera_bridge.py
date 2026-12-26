import csv
import hashlib
import os
from pathlib import Path

import httpx
import numpy as np

from fastapi import HTTPException

BACKEND = Path(__file__).resolve().parents[1]
env = dict(line.split("=", 1) for line in (BACKEND / ".env").read_text().splitlines() if "=" in line)
ROOT = Path(os.environ.get("CERA_ROOT", env["CERA_ROOT"])).resolve()
API = os.environ.get("CERA_API_URL", env["CERA_API_URL"]).rstrip("/")
RUNS = BACKEND.parent / "output/arena"
if RUNS.resolve().is_relative_to(ROOT):
    raise RuntimeError("Arena output must be outside CERA_ROOT")

def reference_sequence(fasta):
    lines = fasta.read_text(encoding="utf-8").splitlines()
    if not lines or not lines[0].startswith(">") or any(line.startswith(">") for line in lines[1:]):
        raise ValueError("Expected one FASTA reference")
    return "".join(line.strip() for line in lines[1:])


def paths():
    for key, folder, split, ref in [
        ("amylase", "amylase", "close_to_far", "amylase_reference"),
        ("ired", "ired", "two_to_many", "ired_reference"),
        *((f"hydro_{p}", "hydro", "low_to_high", f"hydro_references/{p}") for p in ("P01053","P06241","P0A9X9"))
    ]:
        suffix = "_v2" if key == "amylase" else ""
        files = (ROOT/f"data/raw/flip2/{folder}/{split}.csv", ROOT/f"data/{ref}.fasta",
                 ROOT/f"output/representations/{key}_esm2_c731040{suffix}.npz")
        if all(p.is_file() for p in files):
            yield key, files

def inventory():
    rows = []
    for key, (_, _, cache) in paths():
        with np.load(cache, allow_pickle=False) as z:
            if {"identifiers","vectors"} <= set(z.files):
                rows.append(dict(id=key, variants=len(z["identifiers"]), cache=cache.name,
                                 zero_shot="zero_shot" in z.files))
    return rows

def load(key):
    files = dict(paths()).get(key)
    if not files:
        raise ValueError("Unknown dataset")
    csv_path, fasta, cache = files
    ref = reference_sequence(fasta)
    scores, mutations = {}, {}
    with csv_path.open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            seq = row["sequence"]
            if len(seq) != len(ref):
                continue
            vid = hashlib.sha256(seq.encode()).hexdigest()
            scores[vid] = float(row["target"])
            mutations[vid] = sum(a != b for a,b in zip(seq,ref))
    with np.load(cache, allow_pickle=False) as z:
        ids, x = z["identifiers"], z["vectors"]
        zs = z["zero_shot"] if "zero_shot" in z.files else None
    if len(set(ids)) != len(ids) or any(i not in scores for i in ids):
        raise ValueError("Cache identifiers do not align to measured sequences")
    if x.ndim != 2 or len(x) != len(ids) or not np.isfinite(x).all():
        raise ValueError("Invalid feature vectors")
    fingerprints = {}
    for p in files:
        with p.open("rb") as f:
            fingerprints[p.name] = hashlib.file_digest(f, "sha256").hexdigest()
    return ids, x, np.array([scores[i] for i in ids]), np.array([mutations[i] for i in ids]), zs, fingerprints

async def proxy(path):
    try:
        async with httpx.AsyncClient(timeout=3, trust_env=False) as client:
            r = await client.get(API + "/api/" + path)
        if r.status_code == 404 and path.startswith("projects/"):
            raise HTTPException(404, "Project not found")
        r.raise_for_status()
        return r.json()
    except (httpx.HTTPError, ValueError) as e:
        raise HTTPException(503, "CERA API unavailable") from e
