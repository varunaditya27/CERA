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
        <h1>The measured data behind every search.</h1>
      </header>
      <div className="cards">
        {used.map((p) => (
          <article key={p.id} className="card">
            <p className="eyebrow">{p.role}</p>
            <h2>{p.name}</h2>
            {count(p.id) !== undefined && (
              <p className="big-number">{count(p.id)?.toLocaleString('en')} variants</p>
            )}
            <p className="small">{p.use}</p>
            <a className="text-link" href={p.source} rel="noreferrer" target="_blank">
              Original data source
            </a>
          </article>
        ))}
      </div>
    </div>
  );
}
