"""Projects: upload, Pick, results and Watch. Local only, no login."""
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, ConfigDict, Field

from app.api.web_experiments import local_only
from app.llm.local_advisor import AdvisorConfigurationError, local_gemini_configuration
from app.projects import service
from app.projects.examples import EXAMPLES, STARTING, example_upload
from app.projects.parse import UploadError
from app.workspace.goals_service import GoalChanged, load_goal

router = APIRouter()


class NewProject(BaseModel):
    model_config = ConfigDict(extra='forbid')
    name: str = Field(max_length=80)
    sequence: str = Field(default='', max_length=5000)
    csv: str = Field(max_length=2_000_000)
    hide_scores: int | None = None
    goal_id: str | None = None
    goal_sha256: str | None = None


class NewExample(BaseModel):
    model_config = ConfigDict(extra='forbid')
    dataset: str


class Results(BaseModel):
    model_config = ConfigDict(extra='forbid')
    scores: dict[str, float]


class Safer(BaseModel):
    model_config = ConfigDict(extra='forbid')
    use: bool


def guarded(call, *args, **kwargs):
    try:
        return call(*args, **kwargs)
    except service.NotFound as error:
        raise HTTPException(404, str(error)) from error
    except (service.Refused, UploadError) as error:
        raise HTTPException(422, str(error)) from error


def goal_from(body):
    if body.goal_id is None:
        return None
    try:
        saved = load_goal(body.goal_id, body.goal_sha256)
    except (GoalChanged, ValueError, OSError) as error:
        raise HTTPException(422, 'The saved goal could not be used. Compile it again.') from error
    return {'id': saved['id'], 'text': saved['input_goal'], 'specification': saved['specification']}


@router.post('/api/projects', status_code=201)
def create_project(body: NewProject, request: Request):
    local_only(request)
    return {'id': guarded(service.create, body.name, body.sequence, body.csv, body.hide_scores, goal_from(body))}


@router.get('/api/features')
def features():
    try:
        local_gemini_configuration()
    except AdvisorConfigurationError:
        return {'goal': False}
    return {'goal': True}


@router.get('/api/examples')
def examples():
    return [{'id': k, 'name': v} for k, v in EXAMPLES.items()]


@router.post('/api/projects/example', status_code=201)
def create_example(body: NewExample, request: Request):
    local_only(request)
    try:
        name, sequence, text = example_upload(body.dataset)
    except ValueError as error:
        raise HTTPException(404, str(error)) from error
    return {'id': guarded(service.create, name, sequence, text, STARTING)}


@router.get('/api/examples/{dataset}/file')
def example_file(dataset: str):
    try:
        name, sequence, text = example_upload(dataset)
    except ValueError as error:
        raise HTTPException(404, str(error)) from error
    lines = text.splitlines()
    shown = lines[:STARTING + 1] + [line.rsplit(',', 1)[0] + ',' for line in lines[STARTING + 1:]]
    return PlainTextResponse(f'# sequence: {sequence}\n' + '\n'.join(shown) + '\n', media_type='text/csv',
                             headers={'Content-Disposition': f'attachment; filename="cera_example_{dataset}.csv"'})


@router.get('/api/projects')
def projects():
    return service.listing()


@router.get('/api/projects/{pid}')
def project(pid: str):
    return guarded(service.get, pid)


@router.delete('/api/projects/{pid}', status_code=204)
def remove(pid: str, request: Request):
    local_only(request)
    guarded(service.delete, pid)


@router.get('/api/projects/{pid}/landscape')
def landscape(pid: str):
    return guarded(service.landscape, pid)


@router.post('/api/projects/{pid}/suggest')
def suggest(pid: str, request: Request):
    local_only(request)
    guarded(service.suggest, pid)
    return guarded(service.get, pid)


@router.post('/api/projects/{pid}/safer')
def safer(pid: str, body: Safer, request: Request):
    local_only(request)
    guarded(service.use_safer, pid, body.use)
    return guarded(service.get, pid)


@router.post('/api/projects/{pid}/results')
def results(pid: str, body: Results, request: Request):
    local_only(request)
    guarded(service.add_results, pid, body.scores)
    return guarded(service.get, pid)


@router.post('/api/projects/{pid}/reveal')
def reveal(pid: str, request: Request):
    local_only(request)
    guarded(service.reveal, pid)
    return guarded(service.get, pid)
