import sys, json, numpy as np, torch, torch.nn as nn
from scipy.stats import spearmanr
from scripts.predictor.datasets import NAMES, load
from scripts.predictor.benchmark import features, top_gain
from app.features.variant_vectors import MODEL
dev='cuda'
def mk(d,h=128):
    return nn.Sequential(nn.Linear(d,h),nn.ReLU(),nn.Dropout(0.2),nn.Linear(h,64),nn.ReLU(),nn.Linear(64,1,bias=False)).to(dev)
def pretrain(X,zs,seed,epochs=60):
    torch.manual_seed(seed); m=mk(X.shape[1]); o=torch.optim.Adam(m.parameters(),1e-3,weight_decay=1e-5)
    t=(zs-zs.mean())/zs.std(); n=len(X)
    for e in range(epochs):
        m.train(); p=torch.randperm(n,device=dev)
        for i in range(0,n,256):
            b=p[i:i+256]; l=((m(X[b]).squeeze(1)-t[b])**2).mean(); o.zero_grad(); l.backward(); o.step()
    return m.state_dict()
def finetune(state,X,tr,y,seed,epochs=150,lr=3e-4,loss='rank'):
    torch.manual_seed(seed); m=mk(X.shape[1]); 
    if state is not None: m.load_state_dict(state)
    o=torch.optim.Adam(m.parameters(),lr,weight_decay=1e-5)
    xt=X[tr]; yt=torch.tensor(y,dtype=torch.float32,device=dev); yt=(yt-yt.mean())/(yt.std()+1e-9)
    for e in range(epochs):
        m.train(); s=m(xt).squeeze(1)
        if loss=='rank':
            d=s[:,None]-s[None,:]; tgt=(yt[:,None]>yt[None,:]).float(); w=(yt[:,None]!=yt[None,:]).float()
            l=(nn.functional.binary_cross_entropy_with_logits(d,tgt,reduction='none')*w).sum()/w.sum()
        else: l=((s-yt)**2).mean()
        o.zero_grad(); l.backward(); o.step()
    m.eval(); return m
def run(names,sizes,seeds,variants):
    out={}
    for name in names:
        ref,seqs,yall=load(name); fb=features(name,MODEL.split('/')[-1])
        X=np.hstack([fb['site'],fb['mean']]); X=(X-X.mean(0))/(X.std(0)+1e-6)
        X=torch.tensor(X,dtype=torch.float32,device=dev); zs=torch.tensor(fb['zero_shot'],dtype=torch.float32,device=dev)
        states=[pretrain(X,zs,s) for s in range(5)]
        for n in sizes:
            for v in variants:
                rho=[];g=[]
                for seed in seeds:
                    order=np.random.default_rng(seed).permutation(len(seqs)); tr,te=order[:n],order[n:]
                    ms=[finetune(states[k] if v[0] else None,X,tr,yall[tr],k,loss=v[1]) for k in range(5)]
                    with torch.no_grad(): p=np.mean([ (m(X[te]).squeeze(1)).cpu().numpy() for m in ms],0)
                    rho.append(spearmanr(p,yall[te]).statistic); g.append(top_gain(p,yall[te]))
                out[f'{name}|{n}|{v}']=(float(np.mean(rho)),float(np.mean(g)))
            print(name,n,{k.split('|')[2]:round(r[0],2) for k,r in out.items() if k.startswith(f'{name}|{n}|')},flush=True)
    return out
if __name__=='__main__':
    run(NAMES,(24,96,192),range(4),[(True,'rank'),(True,'mse'),(False,'rank')])
