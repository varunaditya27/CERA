export default function Band({ tone = 'light', title, intro, id, children }: {
  tone?: 'light' | 'sage' | 'dark'; title?: string; intro?: React.ReactNode; id?: string; children: React.ReactNode;
}) {
  return (
    <section id={id} className={`band ${tone}`} data-tone={tone === 'dark' ? 'dark' : 'light'}>
      <div className="wrap band-in">
        {title && (
          <header className="band-head">
            <h2 className="display t-xl" data-split>{title}</h2>
            {intro && <p className="lead soft" data-rise>{intro}</p>}
          </header>
        )}
        {children}
      </div>
    </section>
  );
}
