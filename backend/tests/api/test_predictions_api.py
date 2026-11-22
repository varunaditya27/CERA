import unittest
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient
from app.api.main import app
from app.api.predictions import prediction_resources
from app.datasets.amylase import DATA


class PredictionApiTest(unittest.TestCase):
    def test_real_prediction_and_invalid_requests(self):
        import csv
        with DATA.open(newline='', encoding='utf-8') as file:
            sequence = next(csv.DictReader(file))['sequence']
        client = TestClient(app)
        result = client.post('/api/predictions/amylase', json={'sequence': sequence})
        self.assertEqual(result.status_code, 200)
        body = result.json()
        self.assertEqual(set(body), {'mean', 'lower', 'upper', 'observed_role', 'representation_source', 'model_sha256'})
        self.assertTrue(np.isfinite([body['mean'], body['lower'], body['upper']]).all())
        self.assertLessEqual(body['lower'], body['mean'])
        self.assertLessEqual(body['mean'], body['upper'])
        self.assertEqual(client.post('/api/predictions/amylase', json={'sequence': 'BAD!'}).status_code, 422)
        self.assertEqual(client.post('/api/predictions/amylase', json={'sequence': sequence, 'score': 1}).status_code, 422)
        self.assertEqual(client.post('/api/predictions/amylase', json={'sequence': 'A'}).status_code, 422)
        model, _, reference = prediction_resources()
        with patch('app.api.predictions.prediction_resources', return_value=(model, {}, reference)):
            with patch('app.features.online_amylase.represent_new', return_value=np.zeros(320)) as generate:
                response = client.post('/api/predictions/amylase', json={'sequence': reference})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()['representation_source'], 'generated')
                generate.assert_called_once_with(reference)
            with patch('app.features.online_amylase.represent_new', side_effect=ValueError('bad model')):
                self.assertEqual(client.post('/api/predictions/amylase', json={'sequence': reference}).status_code, 503)
        with patch('app.api.predictions.prediction_resources', side_effect=ValueError('bad source')):
            self.assertEqual(client.post('/api/predictions/amylase', json={'sequence': sequence}).status_code, 503)

    def test_reference_sequence_matches_validation(self):
        from app.datasets.amylase import REFERENCE
        body = TestClient(app).get('/api/predictions/amylase/reference').json()
        self.assertEqual(body, {'sequence': ''.join(REFERENCE.read_text(encoding='utf-8').splitlines()[1:]), 'max_changes': 4})
