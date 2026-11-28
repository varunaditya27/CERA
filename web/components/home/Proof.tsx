'use client';

import { useEffect, useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { api, type Mixed } from '@/lib/api';
import Count from '@/components/Count';
import Term from '@/components/Term';

export default function Proof() {
  const [data, setData] = useState<Mixed | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { api<Mixed>('/api/results/mixed-search').then(setData).catch(() => setFailed(true)); }, []);
  useEffect(() => {
    if (!data || !box.current) return;
    const st = ScrollTrigger.create({ trigger: box.current, start: 'top 80%', once: true, onEnter: () => setShown(true) });
    return () => st.kill();
  }, [data]);

  const rows = data && (['mixed', 'ridge'] as const).map((k) => ({
    key: k, name: k === 'mixed' ? 'Mixed model' : 'Ridge model', pct: (data.methods[k].covered / data.methods[k].measured) * 100,
  }));

  return (
    <section className="sheet dark" data-tone="dark">
      <div className="wrap proof">
        <div className="stack">
          <h2 className="display t-xl" data-split>Measured, not promised.</h2>
          <p className="lead soft" data-rise>How often the real result landed inside the model’s guessed range, on Alpha amylase. Higher is more trustworthy.</p>
          <div className="btn-row" data-rise><a className="btn" href="/evidence" data-magnetic>See all the evidence <span className="arrow">→</span></a></div>
        </div>
        <div ref={box} className="duel">
          {failed && <p className="err">Live numbers need the API on port 8000.</p>}
          {!data && !failed && <><div className="skeleton" style={{ height: 160 }} /><div className="skeleton" style={{ height: 160 }} /></>}
          {rows?.map((r) => (
            <div className="duel-item" key={r.key}>
              <div className="duel-top"><span className="duel-name"><Term k={r.key === 'mixed' ? 'mixed' : 'ridge'}>{r.name}</Term></span><span className="soft num">{data!.methods[r.key].covered} of {data!.methods[r.key].measured} guesses held</span></div>
              <div className="duel-big"><Count to={r.pct} decimals={1} suffix="%" /></div>
              <div className={`bar ${r.key === 'ridge' ? 'mute' : ''}`}><i style={{ ['--w' as string]: shown ? r.pct / 100 : 0 }} /></div>
            </div>
          ))}
          {data && <p className="note soft" data-rise>In {data.pairs} head-to-head searches the mixed model found a better variant {data.mixed_higher} times, tied {data.ties} times, and lost {data.ridge_higher} times.</p>}
        </div>
      </div>
    </section>
  );
}
