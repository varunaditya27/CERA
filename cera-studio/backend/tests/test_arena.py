import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient

from app import arena, cera_bridge
from app.main import app

class ArenaTests(unittest.TestCase):
    def setUp(self):
        self.ids = np.array([f"v{i:03}" for i in range(40)])
        self.x = np.random.default_rng(42).normal(size=(40, 5))
        self.y = self.x[:, 0].copy()
        self.y[-1] = 1e12
        self.data = (self.ids,self.x,self.y,np.r_[np.ones(39),5],self.x[:,1],{})

    def test_leakage(self):
        for strategy in arena.STRATEGIES:
            cfg = arena.Config(strategy=strategy)
            a = arena.replay(cfg,*self.data)
            scores = self.y.copy()
            scores[~np.isin(self.ids,a["initial_pool"])] = 1e9
            b = arena.replay(cfg,self.ids,self.x,scores,*self.data[3:])
            def before(result):
                return [(e["variant_id"],e["predicted_mean"],e["predicted_std"])
                        for e in result["rounds"][0]["picks"]]
            self.assertEqual(before(a),before(b))

    def test_determinism_shared_pool_and_cap(self):
        start = None
        for strategy in arena.STRATEGIES:
            cfg = arena.Config(strategy=strategy)
            a = arena.replay(cfg,*self.data)
            self.assertEqual(a,arena.replay(cfg,*self.data))
            start = start or a["initial_pool"]
            self.assertEqual(start,a["initial_pool"])
            self.assertNotIn(self.ids[-1],start)
            for r in a["rounds"]:
                self.assertNotIn(self.ids[-1],[e["variant_id"] for e in r["picks"]])

    def test_exclusive_save(self):
        with tempfile.TemporaryDirectory(dir=cera_bridge.RUNS.parent) as d:
            key = arena.save(Path(d),{})
            with self.assertRaises(FileExistsError):
                arena.save(Path(d),{},key)

    def test_api(self):
        with tempfile.TemporaryDirectory(dir=cera_bridge.RUNS.parent) as d, patch.object(
            cera_bridge,"RUNS",Path(d)), patch.object(cera_bridge,"load",return_value=self.data):
            client = TestClient(app,client=("127.0.0.1",4000))
            r = client.post("/api/arena/run",json={})
            self.assertEqual(r.status_code,201,r.text)
            key = r.json()["run_id"]
            self.assertIn(key,client.get("/api/arena/runs").json())
            self.assertEqual(client.get("/api/arena/runs/"+key).json(),r.json())
            self.assertEqual(client.get("/api/arena/runs/bad").status_code,400)
            self.assertEqual(TestClient(app).get("/api/arena/runs").status_code,403)
