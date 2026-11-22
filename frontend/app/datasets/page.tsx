import { getDatasets } from '../../lib/datasets';

export const metadata = { title: 'Proteins' };
export const dynamic = 'force-dynamic';

const used = [
  {
    id: 'amylase',
    role: 'Practice protein',
    name: 'Alpha amylase',
    what: 'An enzyme that breaks down starch. Its score is how well a variant removes starch stains.',
    hard: 'Training variants have changes near the active site; the rest have changes farther away.',
    use: 'Used to build and tune the method, so its results are not a fair test.',
    source: 'https://flip.protein.properties/',
  },
  {
    id: 'ired',
    role: 'Test protein',
    name: 'Imine reductase (IRED)',
    what: 'An enzyme used to make medicines. Its score is how much a variant was enriched in a selection test.',
    hard: 'Searches start from variants with one or two changes, while many others have three or more.',
    use: 'Never used for tuning.',
    source: 'https://zenodo.org/records/11357236',
  },
  {
    id: 'hydro',
    role: 'Test proteins',
    name: 'Three core-packing proteins',
    what: 'Small proteins whose stability depends on their tightly packed core. Its score is how much protein a cell keeps, a sign of stability.',
    hard: 'Searches start from the lower-scoring half. Because that half was defined by score, the start is not blind.',
    use: 'Never used for tuning. Each of the three proteins is searched separately.',
    source: 'https://doi.org/10.5281/zenodo.11175470',
  },
];

export default async function Proteins() {
  const datasets = await getDatasets();
  const count = (id: string) => datasets?.find((d) => d.id === id)?.variants;
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Proteins</p>
        <h1>The measured data behind every search.</h1>
        <p className="lead">
          Each dataset is a table of protein variants that a real lab already measured. The search sees a
          score only after it chooses that variant, just as it would in a real experiment.
        </p>
      </header>
      <div className="cards">
        {used.map((p) => (
          <article key={p.id} className="card">
            <p className="eyebrow">{p.role}</p>
            <h2>{p.name}</h2>
            {count(p.id) !== undefined && (
              <p className="big-number">{count(p.id)?.toLocaleString('en')} variants</p>
            )}
            <p>{p.what}</p>
            <p>
              <strong>What makes it hard:</strong> {p.hard}
            </p>
            <p className="small">{p.use}</p>
            <a className="text-link" href={p.source} rel="noreferrer" target="_blank">
              Original data source
            </a>
          </article>
        ))}
      </div>
      <p className="small">
        Two more datasets (GB1 and green fluorescent protein) were catalogued but not used in the studies.
      </p>
    </div>
  );
}
