"""Fine-tune the top layers of ESM-2 with a pairwise ranking loss on its wild-type marginal score.

score(variant) = sum over mutated positions of log p(new residue) - log p(original residue), read from ONE forward
pass over the reference sequence. Training therefore costs one sequence per step, whatever the batch size.
Loss: Bradley-Terry (pairwise logistic) on the labelled variants, as in Hawkins-Hooker et al. (2024).
"""
import gc

import numpy as np
import torch
from scipy.stats import spearmanr
from transformers import AutoTokenizer, EsmForMaskedLM

MODEL = 'facebook/esm2_t33_650M_UR50D'
DEV = 'cuda'


class Marginal:
    def __init__(self, reference, sequences, model_name=MODEL):
        self.tok = AutoTokenizer.from_pretrained(model_name)
        self.model_name = model_name
        self.ids = self.tok(reference, return_tensors='pt')['input_ids'].to(DEV)
        mutated = [[(i, b) for i, (a, b) in enumerate(zip(reference, s)) if a != b] for s in sequences]
        k = max(len(m) for m in mutated)
        pos = torch.zeros(len(mutated), k, dtype=torch.long)
        aa = torch.zeros_like(pos)
        mask = torch.zeros(len(mutated), k)
        for n, row in enumerate(mutated):
            for j, (i, b) in enumerate(row):
                pos[n, j], aa[n, j], mask[n, j] = i + 1, self.tok.convert_tokens_to_ids(b), 1
        self.pos, self.aa, self.mask = pos.to(DEV), aa.to(DEV), mask.to(DEV)
        self.wt = self.ids[0][self.pos]

    def fresh(self, layers):
        model = EsmForMaskedLM.from_pretrained(self.model_name, dtype=torch.bfloat16).to(DEV)
        for p in model.parameters():
            p.requires_grad = False
        total = len(model.esm.encoder.layer)
        train = list(model.esm.encoder.layer[total - layers:]) + [model.lm_head]
        if hasattr(model.esm.encoder, 'emb_layer_norm_after'):
            train.append(model.esm.encoder.emb_layer_norm_after)
        for module in train:
            module.float()
            for p in module.parameters():
                p.requires_grad = True
        return model

    def scores(self, model, index=None):
        with torch.autocast('cuda', dtype=torch.bfloat16):
            logits = model(input_ids=self.ids).logits[0]
        logp = torch.log_softmax(logits.float(), -1)
        pos, aa, mask, wt = self.pos, self.aa, self.mask, self.wt
        if index is not None:
            pos, aa, mask, wt = pos[index], aa[index], mask[index], wt[index]
        return ((logp[pos, aa] - logp[pos, wt]) * mask).sum(1)


def ranking_loss(s, y):
    d = s[:, None] - s[None, :]
    target = (y[:, None] > y[None, :]).float()
    w = (y[:, None] != y[None, :]).float()
    return (torch.nn.functional.binary_cross_entropy_with_logits(d, target, reduction='none') * w).sum() / w.sum()


def fit(marginal, train, y, layers=4, lr=2e-5, steps=40, seed=0, regression=False):
    torch.manual_seed(seed)
    model = marginal.fresh(layers)
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=lr, weight_decay=0.0)
    idx = torch.tensor(train, device=DEV)
    t = torch.tensor(y, dtype=torch.float32, device=DEV)
    t = (t - t.mean()) / (t.std() + 1e-9)
    for _ in range(steps):
        s = marginal.scores(model, idx)
        if regression:
            s = (s - s.mean()) / (s.std() + 1e-9)
            loss = ((s - t) ** 2).mean()
        else:
            loss = ranking_loss(s, t)
        opt.zero_grad()
        loss.backward()
        opt.step()
    model.eval()
    with torch.no_grad():
        out = marginal.scores(model).cpu().numpy()
    del model, opt, s, loss
    gc.collect()
    torch.cuda.empty_cache()
    return out
