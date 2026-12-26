import ipaddress
import json
import re

from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from ..experiments import arena
from .. import cera_bridge as bridge

app = FastAPI(title="CERA Studio")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3001","http://127.0.0.1:3001"],
                   allow_methods=["GET","POST"], allow_headers=["Content-Type"])

class Health(BaseModel):
    cera_root_readable: bool
    cera_api_reachable: bool

class Dataset(BaseModel):
    id: str
    variants: int
    cache: str
    zero_shot: bool

class Pick(BaseModel):
    variant_id: str
    predicted_mean: float
    predicted_std: float
    revealed_score: float
    top10pct_hit: bool | None = None

class Round(BaseModel):
    round: int
    picks: list[Pick]
    batch_best: float
    best_so_far: float
    cumulative_new_measurements: int
    cumulative_top10pct_hits: int
    simple_regret: float
    within_1std_rate: float

class Run(BaseModel):
    run_id: str
    config: arena.Config
    fingerprints: dict[str, str]
    initial_pool: list[str]
    initial_best: float | None = None
    initial_regret: float | None = None
    rounds: list[Round]
    within_1std_rate_definition: str
    code_sha256: dict[str, str] | None = None

from .guards import local

@app.get("/api/health", response_model=Health)
async def health():
    try:
        await bridge.proxy("projects")
        reachable = True
    except HTTPException:
        reachable = False
    return dict(cera_root_readable=(bridge.ROOT/"data").is_dir(), cera_api_reachable=reachable)

@app.get("/api/cera/projects")
async def projects():
    return await bridge.proxy("projects")

@app.get("/api/cera/projects/{project_id}")
async def project(project_id: str):
    if not re.fullmatch("[a-zA-Z0-9_-]{1,128}",project_id):
        raise HTTPException(400,"Invalid project ID")
    return await bridge.proxy("projects/"+project_id)

@app.get("/api/cera/examples")
async def examples():
    return await bridge.proxy("examples")

@app.get("/api/arena/datasets", response_model=list[Dataset])
def datasets():
    return bridge.inventory()

@app.get("/api/arena/strategies")
def strategies():
    return arena.STRATEGIES

@app.post("/api/arena/run", dependencies=[Depends(local)], status_code=201, response_model=Run, response_model_exclude_unset=True)
def run(body: arena.Config):
    try:
        result = arena.replay(body,*bridge.load(body.dataset))
        from hashlib import file_digest
        from pathlib import Path
        result["code_sha256"] = {}
        for module in (arena, bridge):
            source = Path(module.__file__)
            with source.open("rb") as stream:
                result["code_sha256"][source.name] = file_digest(stream, "sha256").hexdigest()
        return dict(run_id=arena.save(bridge.RUNS,result), **result)
    except FileExistsError as e:
        raise HTTPException(409,"Run ID already exists") from e
    except ValueError as e:
        raise HTTPException(422,str(e)) from e

@app.get("/api/arena/runs", dependencies=[Depends(local)])
def runs():
    return sorted(p.stem for p in bridge.RUNS.glob("*.json") if re.fullmatch("[0-9a-f]{32}",p.stem))

@app.get("/api/arena/runs/{run_id}", dependencies=[Depends(local)], response_model=Run, response_model_exclude_unset=True)
def detail(run_id: str):
    if not re.fullmatch("[0-9a-f]{32}",run_id):
        raise HTTPException(400,"Invalid run ID")
    try:
        return json.loads((bridge.RUNS/(run_id+".json")).read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise HTTPException(404,"Unknown run ID") from None

from fastapi import Query
from ..projects import structures, heatmap, schemas


@app.get("/api/proteins", response_model=list[schemas.Protein])
def proteins():
    return structures.inventory()


@app.get("/api/proteins/{protein_id}/structure", response_model=schemas.Structure)
def protein_structure(protein_id: str):
    return structures.fetch(protein_id)


@app.get("/api/proteins/{protein_id}/heatmap", response_model=schemas.Heatmap, response_model_exclude_none=True, dependencies=[Depends(local)])
def protein_heatmap(protein_id: str, run_id: str | None = None, round_number: int | None = Query(None, ge=0)):
    return heatmap.build(protein_id, run_id, round_number)


@app.post("/api/proteins/{protein_id}/structure/upload", response_model=schemas.Structure, dependencies=[Depends(local)], status_code=201)
async def upload_structure(protein_id: str, request: Request, filename: str = Query(max_length=128)):
    seq = structures.reference(protein_id)
    if not re.fullmatch(r"[a-zA-Z0-9_-][a-zA-Z0-9_. -]*\.(pdb|cif)", filename, re.I) or ".." in filename:
        raise HTTPException(400, "Provide a plain .pdb or .cif filename")
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > structures.LIMIT:
            raise HTTPException(413, "Coordinate file exceeds 8 MiB")
        raw.extend(chunk)
    return structures.persist(protein_id, seq, bytes(raw), filename.rsplit(".", 1)[1].lower())

from .molecules import router as molecules_router

app.include_router(molecules_router)
