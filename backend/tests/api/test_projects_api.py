import functools
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.api.main import app
from app.projects import service
from tests.projects.test_service import WT, fake_embed, upload


class ProjectsApiTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        for patcher in (patch.object(service, 'PROJECTS', Path(folder.name)),
                        patch('app.api.projects.service.create', functools.partial(service.create, embed=fake_embed, background=False))):
            patcher.start()
            self.addCleanup(patcher.stop)
        self.client = TestClient(app, client=('127.0.0.1', 50000))

    def make(self, hide=30):
        response = self.client.post('/api/projects', json={'name': 'p', 'sequence': WT, 'csv': upload(), 'hide_scores': hide})
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()['id']

    def test_full_round_over_http(self):
        pid = self.make()
        project = self.client.get(f'/api/projects/{pid}').json()
        self.assertEqual((project['status'], len(project['rounds_detail'][0]['batch'])), ('ready', 10))
        self.assertNotIn('hidden', project)
        self.assertEqual(len(self.client.get(f'/api/projects/{pid}/landscape').json()), 60)
        self.assertEqual(self.client.post(f'/api/projects/{pid}/safer', json={'use': True}).json()['rounds_detail'][0]['chosen'], 'safer')
        after = self.client.post(f'/api/projects/{pid}/reveal').json()
        self.assertEqual(after['measured'], 40)
        self.assertEqual(self.client.post(f'/api/projects/{pid}/suggest').json()['rounds'], 2)
        self.assertEqual(self.client.get('/api/projects').json()[0]['id'], pid)

    def test_errors_are_plain(self):
        self.assertEqual(self.client.get('/api/projects/nothing').status_code, 404)
        bad = self.client.post('/api/projects', json={'name': 'p', 'sequence': WT, 'csv': 'mutations,score\nZ1A,1\n'})
        self.assertEqual(bad.status_code, 422)
        self.assertIn('Row 2', bad.json()['detail'])
        pid = self.make()
        again = self.client.post(f'/api/projects/{pid}/results', json={'scores': {'nope': 1}})
        self.assertEqual(again.status_code, 422)

    def test_delete_over_http(self):
        pid = self.make()
        self.assertEqual(self.client.delete(f'/api/projects/{pid}').status_code, 204)
        self.assertEqual(self.client.get(f'/api/projects/{pid}').status_code, 404)
        self.assertEqual(self.client.delete(f'/api/projects/{pid}').status_code, 404)

    def test_remote_clients_cannot_write(self):
        remote = TestClient(app, client=('203.0.113.9', 50000))
        response = remote.post('/api/projects', json={'name': 'p', 'sequence': WT, 'csv': upload()})
        self.assertEqual(response.status_code, 403)

    def test_example_file_round_trips_through_the_parser(self):
        text = self.client.get('/api/examples/hydro-P0A9X9/file').text
        from app.projects.parse import parse_upload
        sequence, variants = parse_upload('', text)
        self.assertEqual(len(variants), 400)
        self.assertEqual(sum(v['score'] is not None for v in variants), 40)


if __name__ == '__main__':
    unittest.main()
