import hashlib
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient
from rdkit import Chem

from app.api import molecules
from app.experiments import arena
from app.main import app
from app.molecules import datasets, features, predictors


class MoleculeTests(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(tempfile.TemporaryDirectory(dir=datasets.OUTPUT))
        self.root = Path(temp)
        self.smiles = ["C","CC","CCC","O","CO","CCO","C=C","C#N","CN","CCN","CCl","CCCl"]
        raw = ("smiles,value\n"+"".join(f"{s},{i/10}\n" for i,s in enumerate(self.smiles))+"OCC,8\n").encode()
        self.source = datasets.Source("tiny.csv","value",13,hashlib.sha256(raw).hexdigest(),"logS")
        self.enterContext(patch.dict(datasets.SOURCES,{"esol":self.source},clear=True))
        self.enterContext(patch.object(datasets,"RAW",self.root))
        self.enterContext(patch.object(features,"CACHES",self.root/"caches"))
        self.enterContext(patch.object(molecules,"RUNS",self.root/"runs"))
        (self.root/self.source.file).write_bytes(raw)
        labels, invalid, duplicate = datasets.validate(raw,self.source)
        self.assertEqual((invalid,duplicate),([],[13]))
        features.prepare("esol",list(labels))
        self.data, _ = features.cached("esol")
        self.y = np.array([labels[s] for s in self.data["smiles"]])
        self.client = TestClient(app,client=("127.0.0.1",5000))

    def test_descriptors_fingerprints_and_svg(self):
        ethanol = Chem.MolFromSmiles("CCO")
        d = dict(zip(features.NAMES,features.describe(ethanol)))
        self.assertAlmostEqual(d["mw"],46.069,places=2)
        self.assertEqual((d["hbd"],d["hba"],d["ro5_violations"]),(1,1,0))
        self.assertGreater(features.describe(Chem.MolFromSmiles("C"*50))[-1],0)
        bits = self.data["fp"][self.data["smiles"]=="CCO"][0]
        self.assertEqual(bits.shape,(2048,))
        self.assertGreater(bits.sum(),0)
        self.assertEqual(ET.fromstring(features.svg("CCO")).tag.split("}")[-1],"svg")
        with self.assertRaises(ValueError):
            features.svg("C"*161)

    def test_gp(self):
        fp = self.data["fp"]
        k = predictors.tanimoto(fp,fp)
        np.testing.assert_allclose(k,k.T)
        np.testing.assert_allclose(k.diagonal(),1)
        self.assertGreater(np.linalg.eigvalsh(k).min(),-1e-6)
        _, std = predictors.posterior(fp[:4],self.y[:4],fp)
        self.assertLess(std[:4].mean(), std[4:].mean())

    def test_no_hidden_target_leakage(self):
        for strategy in ("random","greedy","ucb","conservative","rf_ucb"):
            cfg = molecules.Config(strategy=strategy,initial_size=3,batch_size=2,rounds=2)
            def replay(y):
                return arena.replay(cfg,self.data["ids"],self.data["fp"],y,None,None,{},**predictors.MODELS)
            before = replay(self.y)
            corrupted = self.y.copy()
            corrupted[~np.isin(self.data["ids"],before["initial_pool"])] = 1e9
            def predictions(r):
                return [(p["variant_id"],p["predicted_mean"],p["predicted_std"]) for p in r["rounds"][0]["picks"]]
            self.assertEqual(predictions(before),predictions(replay(corrupted)),strategy)

    def test_api(self):
        base = "/api/molecules"
        ds = base+"/datasets/esol"
        rows = self.client.get(ds+"/explorer").json()["compounds"]
        self.assertEqual(set(rows[0]),{"compound_id","smiles","xy","descriptors"})
        self.assertEqual(len(rows),12)
        page = self.client.get(ds+"/compounds?descriptor=hbd&minimum=1&limit=1").json()
        self.assertEqual(len(page["compounds"]),1)
        cid = rows[0]["compound_id"]
        svg = self.client.get(ds+"/compound/"+cid+"/svg",params={"background":"#f7f9f4"})
        self.assertEqual(svg.headers["content-type"],"image/svg+xml")
        self.assertEqual(self.client.post(base+"/svg",json={"smiles":"broken"}).status_code,422)
        self.assertEqual(self.client.get(base+"/datasets/unknown/explorer").status_code,404)
        response = self.client.post(base+"/arena/run",json={"initial_size":3,"rounds":1,"batch_size":2})
        self.assertEqual(response.status_code,201,response.text)
        key = response.json()["run_id"]
        self.assertEqual(self.client.get(base+"/arena/runs/"+key).json(),response.json())
        self.assertIn(key,self.client.get(base+"/arena/runs").json())
        self.assertEqual(TestClient(app).get(base+"/arena/runs").status_code,403)
        self.assertEqual(self.client.get(base+"/arena/runs/bad").status_code,400)
        self.assertEqual(self.client.post(base+"/arena/run",json={"strategy":"zero_shot"}).status_code,422)

    def test_refuse_corrupt_cache_and_raw(self):
        path = next(features.CACHES.glob("*.npz"))
        path.write_bytes(b"corruption")
        with self.assertRaisesRegex(ValueError,"SHA-256"):
            features.prepare("esol",self.smiles)
        with self.assertRaisesRegex(ValueError,"SHA-256"):
            datasets.validate(b"bad",self.source)
