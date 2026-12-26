"""Pinned MoleculeNet CSV snapshots. Targets stay on the retrospective replay side."""
import csv
from dataclasses import dataclass
import hashlib
import io
import math
from pathlib import Path

from rdkit import Chem

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / "data/raw/molecules"
OUTPUT = ROOT / "output/molecules"
BASE = "https://deepchemdata.s3-us-west-1.amazonaws.com/datasets/"


@dataclass(frozen=True)
class Source:
    file: str
    target: str
    rows: int
    sha256: str
    unit: str


SOURCES = {
    "esol": Source("delaney-processed.csv", "measured log solubility in mols per litre", 1128,
                   "8c06a76f0c6487d29ab0f903e6a7a7139f189ab3c1178f159c8be8964602f189", "logS mol/L"),
    "freesolv": Source("SAMPL.csv", "expt", 642,
                      "ab5895d914ee87cb563bd7b9611e869527bba45bec6b014d34dc495a0f9dcb72", "kcal/mol"),
    "lipophilicity": Source("Lipophilicity.csv", "exp", 4200,
                            "aed41590cb30609d51d8e08ad3ff06495a76e80e211358801f596b10da69bacd", "logD"),
}


def identifier(smiles):
    return hashlib.sha256(smiles.encode()).hexdigest()


def validate(raw, source):
    if hashlib.sha256(raw).hexdigest() != source.sha256:
        raise ValueError("Raw CSV SHA-256 mismatch")
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8"), newline=""))
    if not {"smiles", source.target}.issubset(reader.fieldnames or []):
        raise ValueError("Missing required CSV columns")
    labels = {}
    invalid, duplicates = [], []
    count = 0
    for count, row in enumerate(reader, 1):
        y = float(row[source.target])
        if not math.isfinite(y):
            raise ValueError(f"Non-finite target at data row {count}")
        mol = Chem.MolFromSmiles(row["smiles"].strip())
        if mol is None or not mol.GetNumAtoms():
            invalid.append(count)
            continue
        canonical = Chem.MolToSmiles(mol)
        if canonical in labels:
            duplicates.append(count)
            continue
        labels[canonical] = y
    if count != source.rows:
        raise ValueError("Unexpected CSV row count")
    return labels, invalid, duplicates
