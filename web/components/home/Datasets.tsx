'use client';

import { useEffect, useState } from 'react';
import { api, type Dataset } from '@/lib/api';
import Count from '@/components/Count';

export default function Datasets() {
  const [rows, setRows] = useState<Dataset[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api<Dataset[]>('/api/datasets').then(setRows).catch(() => setFailed(true)); }, []);

  return (
    <section className="sheet" data-tone="light">
      <div className="wrap datasets">
        <div className="sticky">
          <h2 className="display t-xl" data-split>Five proteins to test it on.</h2>
          <p className="lead soft" data-rise>Real lab results from public benchmarks. The search cannot see a result until it spends a test to reveal it.</p>
        </div>
        <div className="ds-list" data-rise-group>
          {failed && <p className="err">Datasets need the API on port 8000.</p>}
          {!rows && !failed && Array.from({ length: 5 }, (_, i) => <div className="skeleton" key={i} style={{ height: 110 }} />)}
          {rows?.map((d) => (
            <article className="ds" key={d.id}>
              <div><h3>{d.name}</h3><small>{d.source}. {d.note}</small></div>
              <div className="count num">{d.variants ? <Count to={d.variants} /> : 'Not on disk'}</div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
