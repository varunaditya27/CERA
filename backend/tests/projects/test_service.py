import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

from app.projects import service
from app.projects.parse import UploadError

WT = 'ACDEFGHIKLMNPQRSTVWY' * 4
D = 8


def fake_embed(reference, sequences):
    rng = np.random.default_rng(0)
    n = len(sequences)
    site, mean = rng.normal(size=(n, D)), rng.normal(size=(n, D))
    zero = np.array([sum(a != b for a, b in zip(reference, s)) * -1.0 for s in sequences]) + rng.normal(scale=0.1, size=n)
    return zero, site, mean, rng.normal(size=(len(reference), 20))


def upload(count=60, scored=True):
    rows = ['mutations,score']
    for i in range(count):
        position = i % len(WT) + 1
        new = 'G' if WT[position - 1] != 'G' else 'A'
        rows.append(f'{WT[position - 1]}{position}{new}:{WT[(i + 7) % len(WT)]}{(i + 7) % len(WT) + 1}{"G" if WT[(i + 7) % len(WT)] != "G" else "A"},{(i % 9) * 0.5 if scored else ""}')
    return '\n'.join(rows)


class ServiceTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        patch = mock.patch.object(service, 'PROJECTS', Path(folder.name))
        patch.start()
        self.addCleanup(patch.stop)

    def make(self, **kwargs):
        pid = service.create('test', WT, kwargs.pop('csv', upload()), embed=fake_embed, background=False, **kwargs)
        return pid

    def test_example_round_trip(self):
        pid = self.make(hide_scores=30)
        project = service.get(pid)
        self.assertEqual((project['status'], project['measured']), ('ready', 30))
        round_ = project['rounds_detail'][0]
        self.assertEqual(len(round_['batch']), 10)
        self.assertTrue(all(i['lower'] <= i['mean'] <= i['upper'] for i in round_['batch']))
        self.assertTrue(round_['safer'])
        service.reveal(pid)
        project = service.get(pid)
        self.assertEqual(project['measured'], 40)
        self.assertEqual(project['rounds_detail'][0]['watch']['n'], 10)
        self.assertNotEqual(project['watch']['status'], 'waiting')
        service.suggest(pid)
        self.assertEqual(service.get(pid)['rounds'], 2)

    def test_real_mode_takes_typed_results(self):
        rows = upload(60).split('\n')
        csv = '\n'.join(rows[:21] + [r.rsplit(',', 1)[0] + ',' for r in rows[21:]])
        pid = self.make(csv=csv)
        project = service.get(pid)
        self.assertEqual(project['measured'], 20)
        keys = [i['key'] for i in project['rounds_detail'][0]['batch']]
        with self.assertRaises(service.Refused):
            service.reveal(pid)
        service.add_results(pid, {k: 1.0 for k in keys[:3]})
        self.assertEqual(service.get(pid)['watch']['status'], 'waiting')
        with self.assertRaises(service.Refused):
            service.add_results(pid, {keys[0]: 2.0})

    def test_choosing_the_safer_batch_is_remembered(self):
        pid = self.make(hide_scores=30)
        service.use_safer(pid, True)
        picks = {i['key'] for i in service.get(pid)['rounds_detail'][0]['safer']}
        service.reveal(pid)
        results = {r['key'] for r in service.get(pid)['rounds_detail'][0]['results']}
        self.assertEqual(results, picks)

    def test_bad_uploads_are_refused(self):
        with self.assertRaises(UploadError):
            service.create('x', WT, upload(5), embed=fake_embed, background=False)
        with self.assertRaises(UploadError):
            service.create('x', WT, upload(30), embed=fake_embed, background=False)

    def test_failed_features_are_reported_not_hidden(self):
        def broken(reference, sequences):
            raise RuntimeError('A GPU is required to read new sequences.')
        pid = service.create('x', WT, upload(), hide_scores=30, embed=broken, background=False)
        project = service.get(pid)
        self.assertEqual((project['status'], project['error']), ('failed', 'A GPU is required to read new sequences.'))

    def test_results_can_be_added_in_several_steps(self):
        pid = self.make(hide_scores=30)
        keys = [i['key'] for i in service.get(pid)['rounds_detail'][0]['batch']]
        service.add_results(pid, {k: 0.5 for k in keys[:3]})
        self.assertEqual(service.get(pid)['watch']['status'], 'waiting')
        service.add_results(pid, {k: 0.5 for k in keys[3:8]})
        project = service.get(pid)
        self.assertEqual(project['rounds_detail'][0]['watch']['n'], 8)
        self.assertEqual(project['history'][0]['best'], max(project['start_best'], 0.5))

    def test_constant_scores_are_refused(self):
        lines = [line.rsplit(',', 1)[0] for line in upload(30).split('\n')[1:]]
        rows = ['mutations,score'] + [line + ',1' for line in lines[:20]] + [line + ',' for line in lines[20:]]
        with self.assertRaisesRegex(UploadError, 'all the same'):
            service.create('x', WT, '\n'.join(rows), embed=fake_embed, background=False)

    def test_interrupted_reading_is_reported_and_delete_removes_the_project(self):
        pid = self.make(hide_scores=30)
        project = service._load(pid)
        project['status'] = 'preparing'
        service._save(project)
        self.assertEqual(service.get(pid)['status'], 'failed')
        self.assertIn('interrupted', service.get(pid)['error'])
        service.delete(pid)
        with self.assertRaises(service.NotFound):
            service.get(pid)
        self.assertEqual(service.listing(), [])

    def test_landscape_marks_measured_and_suggested(self):
        pid = self.make(hide_scores=30)
        states = [p['state'] for p in service.landscape(pid)]
        self.assertEqual((states.count('measured'), states.count('suggested')), (30, 10))


if __name__ == '__main__':
    unittest.main()
