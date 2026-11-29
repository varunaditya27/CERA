import unittest

from fastapi.testclient import TestClient
from app.api.main import CATALOG, FILES, app


class DatasetFilesTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_preview_and_download_for_every_present_dataset(self):
        for identifier in FILES:
            if not FILES[identifier].is_file():
                continue
            preview = self.client.get(f'/api/datasets/{identifier}/preview?rows=3').json()
            self.assertEqual(len(preview['rows']), 3)
            self.assertTrue(all(len(row) == len(preview['columns']) for row in preview['rows']))
            download = self.client.get(f'/api/datasets/{identifier}/download')
            self.assertEqual(download.status_code, 200)
            self.assertEqual(download.content, FILES[identifier].read_bytes())
            self.assertIn(f'cera_{identifier}_', download.headers['content-disposition'])

    def test_unknown_dataset_is_not_found(self):
        self.assertEqual(self.client.get('/api/datasets/nope/preview').status_code, 404)
        self.assertEqual(self.client.get('/api/datasets/..%2Fsecret/download').status_code, 404)
        self.assertEqual(len(FILES), len(CATALOG))
