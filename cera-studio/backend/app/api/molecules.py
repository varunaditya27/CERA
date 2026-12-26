import hashlib
import json
import re
from pathlib import Path
from typing import Literal

import numpy as np
import rdkit
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field

from .guards import local
from ..experiments import arena
from ..molecules import datasets, features, predictors

router = APIRouter(prefix="/api/molecules", tags=["Molecules"])
RUNS = datasets.OUTPUT / "arena"
Strategy = Literal["random","greedy","ucb","conservative","rf_ucb"]
Descriptor = Literal["mw","logp","hbd","hba","tpsa","rotatable","qed","ro5_violations"]


class Config(BaseModel):
    model_config = ConfigDict(extra="forbid")
    dataset: Literal["esol","freesolv","lipophilicity"] = "esol"
    strategy: Strategy = "greedy"
    seed: int = Field(0, ge=0, le=2**32-1)
    initial_size: int = Field(8, ge=2, le=128)
    rounds: int = Field(3, ge=1, le=20)
    batch_size: int = Field(4, ge=1, le=16)
    beta: float = Field(1, ge=0, le=10)
    uncertainty_penalty: float = Field(.5, ge=0, le=1)
    distance_penalty: float = Field(.3, ge=0, le=1)
    diversity_bonus: float = Field(.1, ge=0, le=1)


class Preview(BaseModel):
    smiles: str = Field(min_length=1, max_length=2048)
    background: str = Field("#ffffff", pattern=r"^#[0-9a-fA-F]{6}$")
    foreground: str = Field("#112e29", pattern=r"^#[0-9a-fA-F]{6}$")


def load(key):
    if key not in datasets.SOURCES:
        raise HTTPException(404, "Unknown molecule dataset")
    try:
        return features.cached(key)
    except (OSError,ValueError) as exc:
        raise HTTPException(503, str(exc)) from exc


def records(data, indices):
    return [dict(compound_id=str(data["ids"][i]), smiles=str(data["smiles"][i]),
                 descriptors=dict(zip(features.NAMES,data["descriptors"][i].tolist())),
                 xy=data["xy"][i].tolist()) for i in indices]


@router.get("/status")
def status():
    states = {}
    for key in datasets.SOURCES:
        try:
            load(key)
            states[key] = "ready"
        except HTTPException as exc:
            states[key] = exc.detail
    return dict(rdkit_version=rdkit.__version__, datasets=states)


@router.get("/datasets")
def catalog():
    result = []
    for key, source in datasets.SOURCES.items():
        try:
            a, digest = load(key)
            result.append(dict(id=key, unit=source.unit, compounds=len(a["ids"]), cache_sha256=digest,
                               raw_sha256=source.sha256, objective="maximize measured numeric value"))
        except HTTPException as exc:
            result.append(dict(id=key, unit=source.unit, unavailable=exc.detail))
    return result


@router.get("/datasets/{dataset_id}/explorer")
def explorer(dataset_id: str):
    a, digest = load(dataset_id)
    return dict(dataset=dataset_id, projection="PCA of centered 2048-bit Morgan fingerprints (radius 2)",
                cache_sha256=digest, compounds=records(a,range(len(a["ids"]))))


@router.get("/datasets/{dataset_id}/compounds")
def compounds(dataset_id: str, q: str = Query("",max_length=256), offset: int = Query(0,ge=0),
              limit: int = Query(50,ge=1,le=200), descriptor: Descriptor = "mw",
              minimum: float | None = Query(None,allow_inf_nan=False),
              maximum: float | None = Query(None,allow_inf_nan=False)):
    if minimum is not None and maximum is not None and minimum > maximum:
        raise HTTPException(422,"Minimum exceeds maximum")
    a, _ = load(dataset_id)
    values = a["descriptors"][:,features.NAMES.index(descriptor)]
    indices = [i for i,(s,k) in enumerate(zip(a["smiles"],a["ids"])) if (q in s or q in k)
               and (minimum is None or values[i]>=minimum) and (maximum is None or values[i]<=maximum)]
    return dict(total=len(indices),offset=offset,limit=limit,compounds=records(a,indices[offset:offset+limit]))


def image(s, bg, fg):
    try:
        return Response(features.svg(s,bg,fg), media_type="image/svg+xml",
                        headers={"Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'",
                                 "X-Content-Type-Options":"nosniff"})
    except ValueError as exc:
        raise HTTPException(422,str(exc)) from exc


@router.post("/svg")
def preview(body: Preview):
    return image(body.smiles,body.background,body.foreground)


@router.get("/datasets/{dataset_id}/compound/{compound_id}/svg")
def depiction(dataset_id: str, compound_id: str, background: str="#ffffff", foreground: str="#112e29"):
    a, _ = load(dataset_id)
    idx = np.flatnonzero(a["ids"] == compound_id)
    if not len(idx):
        raise HTTPException(404,"Unknown compound")
    return image(a["smiles"][idx[0]],background,foreground)


@router.post("/arena/run",status_code=201,dependencies=[Depends(local)])
def run(body: Config):
    a, digest = load(body.dataset)
    source = datasets.SOURCES[body.dataset]
    try:
        labels, _, _ = datasets.validate((datasets.RAW/source.file).read_bytes(),source)
        if set(labels) != set(a["smiles"]):
            raise ValueError("Raw dataset does not match compound cache")
    except (ValueError,OSError) as exc:
        raise HTTPException(503,str(exc)) from exc
    y = np.array([labels[s] for s in a["smiles"]])
    try:
        result = arena.replay(body,a["ids"],a["fp"],y,None,None,{"raw":source.sha256,"cache":digest},
                              **predictors.MODELS)
        result.update(unit=source.unit, objective="maximize measured numeric value",
                      rdkit_version=rdkit.__version__,code_sha256={
                          Path(m.__file__).name: hashlib.sha256(Path(m.__file__).read_bytes()).hexdigest()
                          for m in (arena,features,predictors,datasets)})
        key = arena.save(RUNS,result)
    except ValueError as exc:
        raise HTTPException(422,str(exc)) from exc
    except FileExistsError as exc:
        raise HTTPException(409,"Run ID already exists") from exc
    return dict(run_id=key, **result)


@router.get("/arena/runs",dependencies=[Depends(local)])
def runs():
    return sorted(p.stem for p in RUNS.glob("*.json") if re.fullmatch("[0-9a-f]{32}",p.stem))


@router.get("/arena/runs/{run_id}",dependencies=[Depends(local)])
def detail(run_id: str):
    if not re.fullmatch("[0-9a-f]{32}",run_id):
        raise HTTPException(400,"Invalid run ID")
    try:
        return json.loads((RUNS/(run_id+".json")).read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise HTTPException(404,"Unknown run") from None
