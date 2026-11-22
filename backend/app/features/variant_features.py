"""Per-variant features from a masked protein language model and the wild-type reference."""
import numpy as np
import torch
from transformers import AutoModel, AutoModelForMaskedLM, AutoTokenizer

AMINO = 'ACDEFGHIKLMNPQRSTVWY'


def mutations(sequence, reference):
    return [(i, a, b) for i, (a, b) in enumerate(zip(reference, sequence)) if a != b]


def zero_shot_scores(model, tokenizer, reference, sequences, device):
    """Wild-type-marginal score: sum over mutations of log p(mutant) - log p(wild type), one pass."""
    inputs = tokenizer(reference, return_tensors='pt').to(device)
    with torch.inference_mode():
        logits = model(**inputs).logits[0, 1:-1].float()
    logp = torch.log_softmax(logits, dim=-1).cpu().numpy()
    index = {a: tokenizer.convert_tokens_to_ids(a) for a in AMINO}
    return np.asarray([sum(logp[i, index[b]] - logp[i, index[a]] for i, a, b in mutations(s, reference))
                       for s in sequences])


def embeddings(model, tokenizer, reference, sequences, device, batch_size=16):
    """Whole-sequence mean embedding and mean embedding over mutated positions (zeros if none)."""
    means, sites = [], []
    for start in range(0, len(sequences), batch_size):
        batch = sequences[start:start + batch_size]
        inputs = tokenizer(batch, return_tensors='pt', padding=True).to(device)
        with torch.inference_mode():
            hidden = model(**inputs).last_hidden_state[:, 1:-1].float()
        for row, sequence in zip(hidden, batch):
            row = row[:len(sequence)]
            positions = [i for i, _, _ in mutations(sequence, reference)]
            means.append(row.mean(0).cpu().numpy())
            sites.append(row[positions].mean(0).cpu().numpy() if positions else np.zeros(row.shape[1], np.float32))
    return np.asarray(means), np.asarray(sites)


def extract(model_name, reference, sequences, device='cuda', batch_size=16):
    tokenizer = AutoTokenizer.from_pretrained(model_name)
    lm = AutoModelForMaskedLM.from_pretrained(model_name, torch_dtype=torch.float16).to(device).eval()
    zero = zero_shot_scores(lm, tokenizer, reference, sequences, device)
    mean, site = embeddings(lm.base_model if hasattr(lm, 'base_model') else lm, tokenizer, reference,
                            sequences, device, batch_size)
    return {'zero_shot': zero, 'mean': mean, 'site': site}


def load_masked_lm(model_name, device='cuda'):
    tokenizer = AutoTokenizer.from_pretrained(model_name)
    return tokenizer, AutoModelForMaskedLM.from_pretrained(model_name, dtype=torch.float16).to(device).eval()
