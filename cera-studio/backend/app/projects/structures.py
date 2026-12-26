"""Read CERA proteins and cache verified coordinate files in Studio."""
import hashlib
import io
import json
import math
import os
import re
import tempfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from Bio.Data.PDBData import protein_letters_3to1
from fastapi import HTTPException
from pdbx.reader import PdbxReader

from .. import cera_bridge as bridge

STORE = bridge.BACKEND.parent / "output/structures"
LIMIT = 8 * 1024 * 1024
ACCESSIONS = {f"hydro_{acc}": acc for acc in ("P01053", "P06241", "P0A9X9")}


def safe_id(value):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", value):
        raise HTTPException(400, "Invalid protein ID")
    return value


def project_file(key):
    root = (bridge.ROOT / "output/projects").resolve()
    path = (root / safe_id(key) / "project.json").resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise HTTPException(404, "Unknown protein")
    return path


def inventory():
    result = [dict(id=k, name=k, kind="benchmark", accession=ACCESSIONS.get(k)) for k, _ in bridge.paths()]
    for path in sorted((bridge.ROOT / "output/projects").glob("*/project.json")):
        key = path.parent.name
        if re.fullmatch(r"[0-9a-f]{12}", key):
            data = json.loads(project_file(key).read_text(encoding="utf-8"))
            result.append(dict(id=key, name=data.get("name", key), kind="project", accession=None))
    return result


def reference(key):
    paths = dict(bridge.paths()).get(safe_id(key))
    if paths:
        return bridge.reference_sequence(paths[1])
    return json.loads(project_file(key).read_text(encoding="utf-8"))["sequence"]


def coordinates(text, fmt):
    """Extract CA sites from model one, retaining viewer chain and residue numbers."""
    if fmt == "pdb":
        def rows():
            for line in text.splitlines():
                if line.startswith("ENDMDL"):
                    break
                if line.startswith("ATOM  ") and line[12:16].strip() == "CA":
                    yield (line[21].strip(), int(line[22:26]), line[26].strip(), line[17:20].strip(),
                           [float(line[i:i+8]) for i in (30, 38, 46)])
    else:
        blocks = []
        PdbxReader(io.StringIO(text)).read(blocks)
        atoms = blocks[0].get_object("atom_site")
        def rows():
            attrs = atoms.attribute_list
            for row in atoms.row_list:
                d = dict(zip(attrs, row))
                if d.get("pdbx_PDB_model_num", "1") != "1" or d["group_PDB"] != "ATOM" or d["label_atom_id"] != "CA":
                    continue
                yield (d.get("auth_asym_id", d["label_asym_id"]), int(d.get("auth_seq_id", d["label_seq_id"])),
                       d.get("pdbx_PDB_ins_code", "?"), d["label_comp_id"], [float(d["Cartn_"+a]) for a in "xyz"])
    chains = defaultdict(dict)
    for chain, number, ins, name, xyz in rows():
        if not all(map(math.isfinite, xyz)):
            raise ValueError("Non-finite coordinates")
        if ins in ("", ".", "?"):
            chains[chain][number] = protein_letters_3to1.get(name, "X")
    if not chains:
        raise ValueError("No protein alpha-carbon coordinates")
    return chains


def mapped_sites(chains, seq):
    for chain, sites in chains.items():
        residues = list(sites)
        observed = "".join(sites.values())
        offset = observed.find(seq)
        if offset >= 0 and observed.find(seq, offset+1) < 0:
            return [{"chain": chain, "resi": n} for n in residues[offset:offset+len(seq)]]
    return []


def folder(key, upload):
    root = bridge.BACKEND.parent.resolve()
    path = STORE / ("uploads" if upload else "alphafold") / safe_id(key)
    if not path.resolve().is_relative_to(root) or path.resolve().is_relative_to(bridge.ROOT):
        raise HTTPException(400, "Invalid structure directory")
    return path


def atomic(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(data)
            f.close()
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)


def persist(key, seq, raw, fmt, source=None, entity=None):
    try:
        text = raw.decode("utf-8")
        mapping = mapped_sites(coordinates(text, fmt), seq)
    except Exception as exc:
        raise HTTPException(422, "Unreadable protein coordinates") from exc
    path = folder(key, source is None)
    path.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(raw).hexdigest()
    meta = dict(format=fmt, sha256=digest, source_url=source, entity=entity,
                timestamp=datetime.now(timezone.utc).isoformat(), plddt_available=source is not None,
                residue_map=mapping)
    atomic(path / (digest+"."+fmt), raw)
    atomic(path / "metadata.json", json.dumps(meta).encode())
    return dict(metadata=meta, coordinates=text)


def fetch(key):
    seq = reference(key)
    for upload in (True, False):
        directory = folder(key, upload)
        manifest = directory / "metadata.json"
        if manifest.exists():
            meta = json.loads(manifest.read_text(encoding="utf-8"))
            if not re.fullmatch("[0-9a-f]{64}", meta["sha256"]) or meta["format"] not in ("pdb", "cif"):
                raise HTTPException(500, "Invalid structure metadata")
            raw = (directory / (meta["sha256"]+"."+meta["format"])).read_bytes()
            if hashlib.sha256(raw).hexdigest() != meta["sha256"]:
                raise HTTPException(500, "Structure fingerprint mismatch")
            return dict(metadata=meta, coordinates=raw.decode())
    acc = ACCESSIONS.get(key)
    if not acc:
        raise HTTPException(404, "No verified accession. Upload coordinates for this protein.")
    try:
        with httpx.Client(timeout=18) as client:
            r = client.get("https://alphafold.ebi.ac.uk/api/prediction/"+acc)
            if r.status_code == 404:
                raise HTTPException(404, "AlphaFold has no model for this accession")
            r.raise_for_status()
            for item in r.json():
                if item.get("uniprotAccession") != acc or seq not in (item.get("sequence") or ""):
                    continue
                for fmt in ("pdb", "cif"):
                    url = item.get(fmt+"Url")
                    if not url or urlsplit(url).scheme != "https" or urlsplit(url).hostname != "alphafold.ebi.ac.uk":
                        continue
                    with client.stream("GET", url) as response:
                        response.raise_for_status()
                        data = bytearray()
                        for chunk in response.iter_bytes():
                            data.extend(chunk)
                            if len(data) > LIMIT:
                                raise HTTPException(413, "Coordinate file exceeds 8 MiB")
                    return persist(key, seq, bytes(data), fmt, url, item.get("modelEntityId"))
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(503, "AlphaFold is currently unavailable") from exc
    raise HTTPException(404, "No verified AlphaFold model matches this reference fragment")
