"""Per-position language-model profile of each reference sequence (no labels used).

One forward pass over the reference gives log p(residue | context) for all 20 residues at every position
(masked-free "wild-type marginals") and the final-layer embedding of every position.
Output: output/variant_features/<name>_wtprofile_<model>.npz with keys logp [L,20], emb [L,d], residues (20 letters).
"""
import numpy as np
import torch
from transformers import AutoTokenizer, EsmForMaskedLM

from scripts.predictor.datasets import NAMES, ROOT, load

AA = 'ACDEFGHIKLMNPQRSTVWY'
MODEL = 'facebook/esm2_t33_650M_UR50D'


def main():
    tok = AutoTokenizer.from_pretrained(MODEL)
    model = EsmForMaskedLM.from_pretrained(MODEL, dtype=torch.bfloat16).cuda().eval()
    cols = torch.tensor(tok.convert_tokens_to_ids(list(AA))).cuda()
    for name in NAMES:
        reference, _, _ = load(name)
        ids = tok(reference, return_tensors='pt')['input_ids'].cuda()
        with torch.no_grad():
            out = model(input_ids=ids, output_hidden_states=True)
        logp = torch.log_softmax(out.logits[0].float(), -1)[1:-1][:, cols].cpu().numpy()
        emb = out.hidden_states[-1][0, 1:-1].float().cpu().numpy()
        path = ROOT / f'output/variant_features/{name}_wtprofile_{MODEL.split("/")[-1]}.npz'
        np.savez(path, logp=logp, emb=emb, residues=np.array(list(AA)))
        print(name, logp.shape, emb.shape, flush=True)


if __name__ == '__main__':
    main()
