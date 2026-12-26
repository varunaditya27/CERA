import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.api.main import app
from app.projects import structures, heatmap

ATOM = b"ATOM      1  CA  ALA A  41      15.000  15.000  15.000  1.00 20.00           C\nEND\n"


class StructureHeatmapTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(dir=structures.STORE)
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.enterContext(patch.object(structures, "STORE", self.root))
        self.client = TestClient(app, client=("127.0.0.1", 3456))

    def test_hidden_targets_never_change_heatmap(self):
        path = self.root / "project.json"
        project = dict(sequence="AA", variants=[
            dict(key="x", sequence="AC", score=None), dict(key="y", sequence="DA", score=2.0),
            dict(key="z", sequence="CD", score=19)], hidden={"x": 8})
        with patch.object(structures, "project_file", return_value=path):
            path.write_text(json.dumps(project))
            first = heatmap.build("example")
            project["hidden"]["x"] = 1e9
            path.write_text(json.dumps(project))
            self.assertEqual(first, heatmap.build("example"))
        self.assertEqual([c["revealed"] for c in first["cells"] if "revealed" in c], [2.0])
        self.assertEqual(first["coverage"], "pool_only")

    def test_upload_then_offline_cache(self):
        with patch.object(structures, "reference", return_value="A"):
            url = "/api/proteins/example/structure"
            r = self.client.post(url+"/upload?filename=model.pdb", content=ATOM)
            self.assertEqual(r.status_code, 201, r.text)
            with patch.object(structures.httpx, "Client", side_effect=AssertionError("network access")):
                cached = self.client.get(url)
            self.assertEqual(cached.json(), r.json())
            self.assertEqual(r.json()["metadata"]["residue_map"], [dict(chain="A", resi=41)])
            self.assertFalse(r.json()["metadata"]["plddt_available"])

    def test_upload_limits(self):
        url = "/api/proteins/example/structure/upload"
        with patch.object(structures, "reference", return_value="A"), patch.object(structures, "LIMIT", 100):
            self.assertEqual(self.client.post(url, params={"filename":"../x.pdb"}, content=ATOM).status_code, 400)
            self.assertEqual(self.client.post(url, params={"filename":"x.cif"}, content=b"x"*101).status_code, 413)
            self.assertEqual(self.client.post(url, params={"filename":"x.pdb"}, content=b"junk").status_code, 422)
            self.assertEqual(TestClient(app).post(url, params={"filename":"x.pdb"},content=ATOM).status_code, 403)

    def test_chemistry(self):
        d = heatmap.chemistry("D", "K")
        self.assertEqual(d["charge"], 2)
        self.assertAlmostEqual(d["hydropathy"], -0.4)
        self.assertAlmostEqual(d["mass"], 13.086, places=2)
        self.assertEqual(d["blosum62"], -1)
