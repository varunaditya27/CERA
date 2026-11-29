"""Read-only API for the CERA research workspace."""
import csv
import os
from pathlib import Path

# This machine's Triton cannot compile its CUDA helper, so torch must not JIT; set before torch is imported anywhere.
os.environ.setdefault('TORCH_DISABLE_NATIVE_JIT', '1')
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from app.api.results import router as results_router
from app.api.predictions import router as predictions_router
from app.api.web_experiments import router as experiments_router
from app.api.web_goals import router as goals_router
from app.api.projects import router as projects_router

ROOT = Path(__file__).resolve().parents[3]
app = FastAPI(title='CERA API', version='0.1.0', description='Dataset catalog and audited research results.')
app.include_router(results_router)
app.include_router(predictions_router)
app.include_router(experiments_router)
app.include_router(goals_router)
app.include_router(projects_router)
app.add_middleware(CORSMiddleware, allow_origins=['http://localhost:3000', 'http://127.0.0.1:3000'], allow_methods=['GET', 'POST', 'DELETE'], allow_headers=['*'])

class Dataset(BaseModel):
    id: str
    name: str
    source: str
    purpose: str
    shift: str
    split: str
    note: str
    variants: int | None
    available: bool

CATALOG = [
    ('amylase', 'Alpha amylase', 'FLIP2', 'Development', 'Position', 'Close to far', 'Mutations move away from the active site.', 'data/raw/flip2/amylase/close_to_far.csv'),
    ('ired', 'Imine reductase', 'FLIP2', 'Evaluation', 'Mutation count', 'Two to many', 'Generalization to variants with more mutations.', 'data/raw/flip2/ired/two_to_many.csv'),
    ('hydro', 'Hydrophobic core', 'FLIP2', 'Evaluation', 'Fitness', 'Low to high', 'Three protein backbones require separate handling.', 'data/raw/flip2/hydro/low_to_high.csv'),
    ('gb1', 'GB1', 'FLIP', 'Additional', 'Fitness', 'Low vs high', 'A four-site protein binding landscape.', 'data/raw/flip/gb1/low_vs_high.csv'),
    ('gfp', 'Green fluorescent protein', 'ProteinGym', 'Additional', 'Not assigned', 'Needs seed split', 'Fluorescence assay with multi-mutant variants.', 'data/raw/proteingym/GFP_AEQVI_Sarkisyan_2016.csv'),
]

@app.get('/api/health')
def health():
    return {'status': 'ok'}

@app.get('/api/datasets', response_model=list[Dataset])
def datasets():
    result = []
    for identifier, name, source, purpose, shift, split, note, relative in CATALOG:
        path = ROOT / relative
        count = None
        if path.is_file():
            with path.open(newline='', encoding='utf-8') as file:
                count = sum(1 for _ in csv.reader(file)) - 1
        result.append(Dataset(id=identifier, name=name, source=source, purpose=purpose, shift=shift, split=split, note=note, variants=count, available=count is not None))
    return result

PREVIEW_ROWS = 25
FILES = {identifier: ROOT / relative for identifier, *_, relative in CATALOG}

def data_file(identifier):
    path = FILES.get(identifier)
    if path is None or not path.is_file():
        raise HTTPException(404, 'Unknown or missing dataset')
    return path

@app.get('/api/datasets/{identifier}/preview')
def dataset_preview(identifier: str, rows: int = PREVIEW_ROWS):
    with data_file(identifier).open(newline='', encoding='utf-8') as file:
        reader = csv.reader(file)
        header = next(reader)
        return {'columns': header, 'rows': [row for _, row in zip(range(max(1, min(rows, 100))), reader)]}

@app.get('/api/datasets/{identifier}/download')
def dataset_download(identifier: str):
    path = data_file(identifier)
    return FileResponse(path, media_type='text/csv', filename=f'cera_{identifier}_{path.name}')
