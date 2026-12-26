import hashlib
import os
import re
import tempfile
from pathlib import Path

import numpy as np
import rdkit
from rdkit import Chem
from rdkit.Chem import Crippen, Descriptors, Lipinski, QED, rdFingerprintGenerator, rdMolDescriptors
from rdkit.Chem.Draw import MolDraw2DSVG

from .datasets import OUTPUT, SOURCES, identifier

CACHES = OUTPUT / "caches"
NAMES = ("mw", "logp", "hbd", "hba", "tpsa", "rotatable", "qed", "ro5_violations")
MORGAN = rdFingerprintGenerator.GetMorganGenerator(radius=2, fpSize=2048)


def describe(mol):
    mw, logp = Descriptors.MolWt(mol), Crippen.MolLogP(mol)
    donors, acceptors = Lipinski.NumHDonors(mol), Lipinski.NumHAcceptors(mol)
    violations = sum((mw > 500, logp > 5, donors > 5, acceptors > 10))
    return (mw, logp, donors, acceptors, rdMolDescriptors.CalcTPSA(mol),
            Lipinski.NumRotatableBonds(mol), QED.qed(mol), violations)


def calculate(smiles):
    ordered = sorted(smiles, key=identifier)
    mols = [Chem.MolFromSmiles(s) for s in ordered]
    fp = np.stack([MORGAN.GetFingerprintAsNumPy(m) for m in mols])
    desc = np.array([describe(m) for m in mols])
    from scipy.linalg import eigh
    centered = fp - fp.mean(axis=0)
    width = centered.shape[1]
    _, vectors = eigh(centered.T @ centered, subset_by_index=[width-2, width-1])
    axes = vectors[:, ::-1].T
    axes *= np.sign(axes[np.arange(len(axes)), np.abs(axes).argmax(axis=1)])[:, None]
    return dict(ids=np.array(list(map(identifier, ordered))), smiles=np.array(ordered),
                fp=fp, descriptors=desc, xy=centered @ axes.T)


def check(arrays):
    if set(arrays) != {"ids","smiles","fp","descriptors","xy"}:
        raise ValueError("Unexpected cache fields")
    ids, smiles = arrays["ids"], arrays["smiles"]
    if ids.ndim != 1 or smiles.shape != ids.shape or not np.array_equal(ids, np.unique(ids)):
        raise ValueError("Invalid cache ordering")
    if ids.tolist() != [identifier(s) for s in smiles]:
        raise ValueError("Compound identifiers mismatch")
    n = len(ids)
    for key, width in (("fp",2048),("descriptors",len(NAMES)),("xy",2)):
        a = arrays[key]
        if a.shape != (n,width) or not np.isfinite(a).all():
            raise ValueError("Invalid cache array "+key)
    if arrays["fp"].dtype != np.uint8 or arrays["fp"].max() > 1:
        raise ValueError("Invalid Morgan fingerprint")


def prefix(key):
    return f"{key}-{rdkit.__version__}-{SOURCES[key].sha256[:16]}-morgan-v2-"


def cached(key):
    paths = list(CACHES.glob(prefix(key)+"*.npz"))
    if not paths:
        raise FileNotFoundError("Dataset cache unavailable. Run scripts.download_molecules.")
    if len(paths) != 1:
        raise ValueError("Ambiguous cache")
    path = paths[0]
    with path.open("rb") as f:
        digest = hashlib.file_digest(f,"sha256").hexdigest()
        if path.stem != prefix(key)+digest:
            raise ValueError("Cache SHA-256 mismatch")
        f.seek(0)
        with np.load(f, allow_pickle=False) as z:
            arrays = dict(z)
    check(arrays)
    return arrays, digest


def prepare(key, smiles):
    try:
        data, digest = cached(key)
    except FileNotFoundError:
        data = calculate(smiles)
        check(data)
        CACHES.mkdir(parents=True,exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=CACHES,delete=False) as stream:
            tmp = Path(stream.name)
        try:
            with tmp.open("wb") as f:
                np.savez_compressed(f, **data)
            digest = hashlib.sha256(tmp.read_bytes()).hexdigest()
            try:
                os.link(tmp,CACHES/(prefix(key)+digest+".npz"))
            except FileExistsError:
                pass
        finally:
            tmp.unlink(missing_ok=True)
    if sorted(smiles) != sorted(data["smiles"]):
        raise ValueError("Raw/cache compound mismatch")
    return digest


def svg(smiles, background="#ffffff", foreground="#112e29"):
    if not 0 < len(smiles) <= 2048 or any(c.isspace() for c in smiles) or "|" in smiles:
        raise ValueError("Expected a plain SMILES string up to 2048 characters")
    mol = Chem.MolFromSmiles(smiles)
    if mol is None or not 0 < mol.GetNumAtoms() <= 160:
        raise ValueError("Expected 1 to 160 atoms")
    def rgb(value):
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
            raise ValueError("Colour must be #RRGGBB")
        return tuple(int(value[i:i+2],16)/255 for i in (1,3,5))
    draw = MolDraw2DSVG(320,240)
    opts = draw.drawOptions()
    opts.setBackgroundColour(rgb(background))
    opts.setSymbolColour(rgb(foreground))
    opts.setAtomPalette({atom.GetAtomicNum():rgb(foreground) for atom in mol.GetAtoms()})
    draw.DrawMolecule(mol)
    draw.FinishDrawing()
    return draw.GetDrawingText()
