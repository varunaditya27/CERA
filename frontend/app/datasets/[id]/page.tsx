import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Download, ExternalLink } from 'lucide-react';
import { getDatasetPreview, getDatasets } from '../../../lib/datasets';
import { datasetLinks } from '../../../lib/dataset-links';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: datasetLinks.find((d) => d.id === id)?.name ?? 'Data' };
}

export default async function DatasetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const link = datasetLinks.find((d) => d.id === id);
  if (!link) notFound();
  const [preview, datasets] = await Promise.all([getDatasetPreview(id), getDatasets()]);
  const total = datasets?.find((d) => d.id === id)?.variants;
  return (
    <div className="page">
      <header className="page-head">
        <Link className="back-link" href="/#data">
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </Link>
        <h1>{link.name}</h1>
        <p className="lead">{link.what}.</p>
        <div className="actions">
          <a className="button" href={`/datasets/${id}/download`} download>
            <Download size={18} aria-hidden="true" /> Download CSV
          </a>
          <a className="button-quiet" href={link.original} rel="noreferrer" target="_blank">
            {link.originalLabel} <ExternalLink size={16} aria-hidden="true" />
          </a>
        </div>
        <p className="small">
          {total !== undefined && total !== null ? `${total.toLocaleString('en')} variants. ` : ''}
          Licence: {link.license}.
        </p>
      </header>
      {preview ? (
        <section aria-label={`First ${preview.rows.length} rows`}>
          <div
            className="table-wrap data-preview"
            tabIndex={0}
            role="region"
            aria-label="Data preview, scrollable"
          >
            <table>
              <thead>
                <tr>
                  {preview.columns.map((c) => (
                    <th key={c} scope="col">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j} title={cell.length > 40 ? cell : undefined}>
                        {cell.length > 40 ? `${cell.slice(0, 40)}…` : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">
            First {preview.rows.length} rows. Long sequences are shortened here and complete in the download.
          </p>
        </section>
      ) : (
        <p className="error" role="alert">
          The data service is not running.
        </p>
      )}
    </div>
  );
}
