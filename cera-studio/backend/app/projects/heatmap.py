"""Score-free pool projection with optional previously revealed single substitutions."""
import csv
import hashlib
import json
import math
import re
from pathlib import Path

import Bio
import numpy as np
from Bio.Data.IUPACData import protein_weights
from Bio.SeqUtils.ProtParamData import kd
from fastapi import HTTPException

from . import structures
from .. import cera_bridge as bridge

AA = "ACDEFGHIKLMNPQRSTVWY"
CHARGE = dict(D=-1, E=-1, H=0.1, K=1, R=1)
lines = [line.split() for line in (Path(Bio.__file__).parent / "Align/substitution_matrices/data/BLOSUM62").read_text().splitlines() if line.strip() and not line.startswith("#")]
BLOSUM = {line[0]: dict(zip(lines[0], map(int, line[1:]))) for line in lines[1:]}


def chemistry(a, b):
    return dict(charge=CHARGE.get(b, 0)-CHARGE.get(a, 0), hydropathy=kd[b]-kd[a],
                mass=protein_weights[b]-protein_weights[a], blosum62=BLOSUM[a][b])


def replay_overlay(key, run_id, round_number, files):
    if not run_id:
        return {}
    if not re.fullmatch("[0-9a-f]{32}", run_id):
        raise HTTPException(400, "Invalid run ID")
    path = bridge.RUNS / (run_id+".json")
    if not path.is_file():
        raise HTTPException(404, "Unknown arena run")
    run = json.loads(path.read_text(encoding="utf-8"))
    if run["config"]["dataset"] != key:
        raise HTTPException(409, "Selected run belongs to another dataset")
    for file in files:
        with file.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != run["fingerprints"].get(file.name):
                raise HTTPException(409, "Run dataset fingerprint mismatch")
    cutoff = len(run["rounds"]) if round_number is None else round_number
    if cutoff > len(run["rounds"]):
        raise HTTPException(422, "Round exceeds replay length")
    return {p["variant_id"]: dict(revealed=p["revealed_score"], predicted=p["predicted_mean"],
                                  uncertainty=p["predicted_std"], **({"active": True} if r["round"] == cutoff and i < 10 else {}))
            for r in run["rounds"] if r["round"] <= cutoff for i, p in enumerate(r["picks"])}


def build(key, run_id=None, round_number=None):
    ref = structures.reference(key)
    files = dict(bridge.paths()).get(key)
    cells = {}
    def cell(i, b):
        return cells.setdefault((i, b), dict(position=i+1, aa=b, pool=False))

    def observe(seq, overlay):
        if len(seq) != len(ref):
            return
        changes = [(i, b) for i, (a, b) in enumerate(zip(ref, seq)) if a != b and b in AA]
        for i, b in changes:
            cell(i, b)["pool"] = True
            if overlay.get("active"):
                cell(i, b)["active"] = True
        if len(changes) == 1:
            cell(*changes[0]).update(overlay)

    mode = "pool_only"
    if files:
        csv_file, _, cache = files
        with np.load(cache, allow_pickle=False) as archive:
            ids = set(archive["identifiers"].tolist())
        overlay = replay_overlay(key, run_id, round_number, files)
        directory = bridge.ROOT / "output/variant_features"
        model = "esm2_t33_650M_UR50D"
        variant = directory / f"{key}_{model}.npz"
        if variant.is_file():
            with np.load(variant, allow_pickle=False) as z:
                scores = z["zero_shot"].reshape(-1)
                if str(z["model"]) != "facebook/"+model or not np.isfinite(scores).all():
                    raise HTTPException(422, "Invalid zero-shot cache")
                for vid, score in zip(z["ids"].tolist(), scores, strict=True):
                    overlay.setdefault(vid, {})["zero_shot"] = float(score)
        with csv_file.open(encoding="utf-8", newline="") as stream:
            for row in csv.DictReader(stream):
                seq = row["sequence"]
                vid = hashlib.sha256(seq.encode()).hexdigest()
                if vid in ids:
                    observe(seq, overlay.get(vid, {}))
        profile = directory / f"{key}_wtprofile_{model}.npz"
        if profile.is_file():
            with np.load(profile, allow_pickle=False) as z:
                matrix = z["logp"]
                if "".join(z["residues"]) != AA or matrix.shape != (len(ref), 20) or not np.isfinite(matrix).all():
                    raise HTTPException(422, "Invalid reference profile")
                for i, a in enumerate(ref):
                    for j, b in enumerate(AA):
                        cell(i, b)["zero_shot"] = float(matrix[i,j]-matrix[i,AA.index(a)])
            mode = "full_dms"
    else:
        if run_id:
            raise HTTPException(422, "Arena runs apply only to benchmark datasets")
        data = json.loads(structures.project_file(key).read_text(encoding="utf-8"))
        for row in data["variants"]:
            score = row.get("score")
            observe(row["sequence"], dict(revealed=score) if isinstance(score, (int,float)) and math.isfinite(score) else {})
    return dict(reference=ref, amino_acids=AA, coverage=mode, cells=list(cells.values()),
                chemistry={a:{b:chemistry(a,b) for b in AA} for a in set(ref) if a in AA})
