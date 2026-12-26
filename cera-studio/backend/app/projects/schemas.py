from typing import Literal

from pydantic import BaseModel, Field


class Protein(BaseModel):
    id: str
    name: str
    kind: Literal["project", "benchmark"]
    accession: str | None


class Residue(BaseModel):
    chain: str
    resi: int


class Metadata(BaseModel):
    format: Literal["pdb", "cif"]
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    source_url: str | None
    entity: str | None
    timestamp: str
    plddt_available: bool
    residue_map: list[Residue]


class Structure(BaseModel):
    coordinates: str
    metadata: Metadata


class Cell(BaseModel):
    position: int = Field(ge=1)
    aa: str
    pool: bool
    active: bool | None = None
    zero_shot: float | None = None
    predicted: float | None = None
    uncertainty: float | None = None
    revealed: float | None = None


class Delta(BaseModel):
    charge: float
    hydropathy: float
    mass: float
    blosum62: int


class Heatmap(BaseModel):
    reference: str
    amino_acids: str
    coverage: Literal["full_dms", "pool_only"]
    cells: list[Cell]
    chemistry: dict[str, dict[str, Delta]]
