"""Projects saved on disk: upload, Pick (suggest the next batch), results, Watch."""
import copy
import json
import os
import random
import re
import shutil
import tempfile
import threading
import time
import uuid
from pathlib import Path

import numpy as np

from app.datasets.amylase import ROOT
from app.experiments.acquisition import choose_acquisition
from app.llm.goal_compiler import DEFAULT_SPEC
from app.predictors.gp_group import fit_gp_group
from app.features.variant_vectors import MODEL
from app.projects.features import encode, model_embed
from app.projects.parse import UploadError, parse_upload
from app.projects.watch import assess
from app.rewards.reward_distance import normalized_distances
from app.rewards.reward_selection import select_batch

PROJECTS = ROOT / 'output/projects'
MIN_MEASURED = 10
BATCH = 10
Z = 1.645
_lock = threading.RLock()
_active = set()


class NotFound(Exception):
    pass


class Refused(ValueError):
    pass


def _path(pid):
    if not re.fullmatch('[0-9a-f]{12}', str(pid)):
        raise NotFound('Unknown project')
    folder = PROJECTS / pid
    if not folder.is_dir():
        raise NotFound('Unknown project')
    return folder


def _write(path, text):
    with tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False, encoding='utf-8') as file:
        file.write(text)
        file.flush()
        os.fsync(file.fileno())
    os.replace(file.name, path)


def _load(pid):
    project = json.loads((_path(pid) / 'project.json').read_text(encoding='utf-8'))
    if project['status'] == 'preparing' and pid not in _active:
        project['status'] = 'failed'
        project['error'] = 'Reading was interrupted, probably by a restart. Delete this project and upload it again.'
        _save(project)
    return project


def _save(project):
    _write(PROJECTS / project['id'] / 'project.json', json.dumps(project, allow_nan=False))


def create(name, sequence, csv_text, hide_scores=None, goal=None, embed=model_embed, background=True):
    """Check the upload, save the project, and read its sequences in the background. Returns the project id."""
    name = (name or '').strip()[:80]
    if not name:
        raise UploadError('Give the project a name.')
    sequence, variants = parse_upload(sequence, csv_text)
    pid = uuid.uuid4().hex[:12]
    hidden = None
    scored = [v for v in variants if v['score'] is not None]
    if hide_scores is not None:
        if len(scored) != len(variants):
            raise UploadError('To hide scores, every row needs a score.')
        if not MIN_MEASURED <= hide_scores < len(variants):
            raise UploadError(f'Start with between {MIN_MEASURED} and {len(variants) - 1} measured variants.')
        shown = set(random.Random(int(pid, 16)).sample([v['key'] for v in variants], hide_scores))
        hidden = {v['key']: v['score'] for v in variants if v['key'] not in shown}
        for v in variants:
            if v['key'] not in shown:
                v['score'] = None
    elif len(scored) < MIN_MEASURED:
        raise UploadError(f'At least {MIN_MEASURED} variants need a measured score.')
    elif len(scored) == len(variants):
        raise UploadError('Leave the score blank for variants you have not measured yet.')
    shown = [v['score'] for v in variants if v['score'] is not None]
    if np.ptp(shown) == 0:
        raise UploadError('The measured scores are all the same, so there is nothing to learn from.')
    project = {'id': pid, 'name': name, 'created': time.time(), 'status': 'preparing', 'error': None,
               'stage': 'Reading sequences', 'start_best': max(shown),
               'sequence': sequence, 'simulate': hidden is not None, 'hidden': hidden,
               'goal': goal, 'variants': [{'key': v['key'], 'sequence': v['sequence'], 'score': v['score']} for v in variants],
               'rounds': []}
    (PROJECTS / pid).mkdir(parents=True)
    _save(project)
    _active.add(pid)
    run = threading.Thread(target=prepare, args=(pid, embed), daemon=True)
    run.start() if background else prepare(pid, embed)
    return pid


def prepare(pid, embed=model_embed):
    with _lock:
        project = _load(pid)
        try:
            keys = [v['key'] for v in project['variants']]
            vectors, coords, d = encode(project['sequence'], keys, [v['sequence'] for v in project['variants']], embed)
            project['stage'] = 'Fitting the model'
            _save(project)
            np.savez(PROJECTS / pid / 'features.npz', keys=np.array(keys), vectors=np.array([vectors[k] for k in keys]), coords=coords, d=d)
            project['status'], project['stage'] = 'ready', 'Choosing the first ten'
            _save(project)
            suggest(pid)
        except Exception as error:
            project = _load(pid)
            project['status'], project['error'] = 'failed', str(error)[:300]
            _save(project)
        finally:
            _active.discard(pid)


def _features(pid):
    with np.load(_path(pid) / 'features.npz', allow_pickle=False) as archive:
        keys = archive['keys'].tolist()
        return keys, dict(zip(keys, archive['vectors'])), archive['coords'], int(archive['d'])


def _picks(round_):
    return round_['safer'] if round_['chosen'] == 'safer' else round_['batch']


def _changes(key):
    return 0 if key == 'WT' else key.count(':') + 1


def _reasons(mean, std):
    mean_rank = mean.argsort().argsort() / max(len(mean) - 1, 1)
    std_rank = std.argsort().argsort() / max(len(std) - 1, 1)

    def reason(i):
        if mean_rank[i] >= 0.9:
            return 'High guess, fairly sure' if std_rank[i] < 0.5 else 'High guess, but unsure'
        if std_rank[i] >= 0.75:
            return 'Unsure here: teaches the most'
        return 'Good guess, some doubt'
    return reason


def _item(key, mean, std, total, reason):
    return {'key': key, 'changes': _changes(key), 'mean': float(mean), 'std': float(std),
            'lower': float(mean - Z * total), 'upper': float(mean + Z * total), 'reason': reason}


def suggest(pid):
    """Fit the Gaussian process on the measured variants and propose the next batch (and a safer alternative)."""
    with _lock:
        project = _load(pid)
        if project['status'] != 'ready':
            raise Refused('The project is not ready yet.')
        if project['rounds'] and not project['rounds'][-1]['results']:
            return project
        keys, vectors, _, d = _features(pid)
        scores = {v['key']: v['score'] for v in project['variants'] if v['score'] is not None}
        candidates = [k for k in keys if k not in scores]
        if not candidates:
            raise Refused('Every variant is measured.')
        members, noise, _ = fit_gp_group(vectors, scores, list(scores), [], 0, [1, 2, 3, 4, 5], d=d)
        posterior = members[0].posterior
        x = np.asarray([vectors[k] for k in candidates], dtype=np.float64)
        mean, std = posterior.predict(x)
        total = np.sqrt(std ** 2 + noise * posterior.scale_y ** 2)
        count = min(BATCH, len(candidates))
        ranges = {k: {'mean': float(m), 'spread': float(s), 'lower': float(m - Z * t), 'upper': float(m + Z * t)}
                  for k, m, s, t in zip(candidates, mean, std, total)}
        reason = _reasons(mean, std)
        at = {k: i for i, k in enumerate(candidates)}
        item = lambda k: _item(k, mean[at[k]], std[at[k]], total[at[k]], reason(at[k]))
        picked = choose_acquisition({k: v['mean'] + v['spread'] for k, v in ranges.items()}, count)
        spec = copy.deepcopy((project['goal'] or {}).get('specification') or DEFAULT_SPEC)
        spec['budget']['batch_size'] = count
        safer = _safer(spec, project, candidates, scores, vectors, mean, std, count)
        number = len(project['rounds']) + 1
        _write(PROJECTS / pid / f'round_{number}.json',
               json.dumps({k: [r['mean'], r['spread'], r['lower'], r['upper']] for k, r in ranges.items()}))
        project['rounds'].append({'n': number, 'created': time.time(), 'measured_before': len(scores), 'chosen': 'standard',
                                  'batch': [item(k) for k in picked], 'safer': [item(k) for k in safer],
                                  'results': [], 'watch': None})
        _save(project)
        return project


def _safer(spec, project, candidates, scores, vectors, mean, std, count):
    sequences = {v['key']: v['sequence'] for v in project['variants']}
    values = np.array(list(scores.values()))
    centre, scale = values.mean(), values.std() or 1.0
    distances = normalized_distances(list(scores), candidates, vectors)['distances']
    pool = {k: {'sequence': sequences[k], 'mean': float((m - centre) / scale), 'spread': float(s / scale), 'distance': distances[k]}
            for k, m, s in zip(candidates, mean, std)}
    return [row['id'] for row in select_batch(spec, pool, project['sequence'], count)]


def use_safer(pid, use):
    with _lock:
        project = _load(pid)
        current = project['rounds'][-1] if project['rounds'] else None
        if current is None or current['results']:
            raise Refused('There is no open batch to change.')
        if use and not current['safer']:
            raise Refused('No safer batch is available.')
        current['chosen'] = 'safer' if use else 'standard'
        _save(project)
        return project


def add_results(pid, new_scores):
    with _lock:
        project = _load(pid)
        by_key = {v['key']: v for v in project['variants']}
        if not new_scores:
            raise Refused('Enter at least one result.')
        for key, score in new_scores.items():
            if key not in by_key:
                raise Refused(f'"{key}" is not in this project.')
            if by_key[key]['score'] is not None:
                raise Refused(f'"{key}" already has a result.')
            if isinstance(score, bool) or not isinstance(score, (int, float)) or not np.isfinite(score):
                raise Refused(f'The result for "{key}" is not a number.')
        current = project['rounds'][-1] if project['rounds'] else None
        predictions = json.loads((PROJECTS / pid / f'round_{current["n"]}.json').read_text()) if current else {}
        chosen = {i['key'] for i in _picks(current)} if current else set()
        for key, score in new_scores.items():
            by_key[key]['score'] = float(score)
            if key in predictions:
                mean, std, lower, upper = predictions[key]
                current['results'].append({'key': key, 'score': float(score), 'mean': mean, 'std': std,
                                           'lower': lower, 'upper': upper, 'in_batch': key in chosen})
        if current:
            current['watch'] = assess(current['results'])
            current['best_after'] = max(v['score'] for v in project['variants'] if v['score'] is not None)
        _save(project)
        return project


def reveal(pid):
    with _lock:
        project = _load(pid)
        if not project['simulate']:
            raise Refused('Only example projects can reveal results from the file.')
        current = project['rounds'][-1] if project['rounds'] else None
        if current is None or current['results']:
            raise Refused('There is no open batch to measure.')
        return add_results(pid, {i['key']: project['hidden'][i['key']] for i in _picks(current)})


def summary(project):
    scored = [v['score'] for v in project['variants'] if v['score'] is not None]
    return {'id': project['id'], 'name': project['name'], 'created': project['created'], 'status': project['status'],
            'error': project['error'], 'stage': project.get('stage'), 'variants': len(project['variants']), 'measured': len(scored),
            'best': max(scored) if scored else None, 'rounds': len(project['rounds']), 'simulate': project['simulate'],
            'watch': overall_watch(project)}


def overall_watch(project):
    rounds = [r for r in project['rounds'] if r['watch']]
    for r in reversed(rounds):
        if r['watch']['status'] != 'waiting':
            return {**r['watch'], 'round': r['n']}
    return {**rounds[-1]['watch'], 'round': rounds[-1]['n']} if rounds else None


def public(project):
    result = summary(project)
    result.update({'sequence': project['sequence'], 'goal': project['goal'], 'rounds_detail': project['rounds'],
                   'start_best': project.get('start_best'), 'model': MODEL, 'predictor': 'Gaussian process on language-model features',
                   'history': [{'round': r['n'], 'best': r.get('best_after'),
                                'status': (r['watch'] or {}).get('status')} for r in project['rounds']]})
    return result


def delete(pid):
    with _lock:
        shutil.rmtree(_path(pid))


def get(pid):
    return public(_load(pid))


def listing():
    if not PROJECTS.is_dir():
        return []
    found = []
    for folder in PROJECTS.iterdir():
        try:
            found.append(summary(_load(folder.name)))
        except (NotFound, OSError, ValueError, KeyError):
            continue
    return sorted(found, key=lambda p: -p['created'])


def landscape(pid):
    project = _load(pid)
    keys, _, coords, _ = _features(pid)
    current = project['rounds'][-1] if project['rounds'] else None
    predictions = json.loads((PROJECTS / pid / f'round_{current["n"]}.json').read_text()) if current else {}
    picks = {i['key'] for i in _picks(current)} if current and not current['results'] else set()
    points = []
    for key, (x, y), variant in zip(keys, coords.tolist(), project['variants']):
        if variant['score'] is not None:
            points.append({'key': key, 'x': x, 'y': y, 'state': 'measured', 'value': variant['score'], 'std': 0.0})
        else:
            mean, std = predictions.get(key, [0.0, 0.0])[:2]
            points.append({'key': key, 'x': x, 'y': y, 'state': 'suggested' if key in picks else 'candidate', 'value': mean, 'std': std})
    return points
