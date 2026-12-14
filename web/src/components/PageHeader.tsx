interface PageHeaderStat {
  value: string;
  label: string;
}

export function PageHeader({
  eyebrow,
  title,
  intro,
  stats,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  stats: [PageHeaderStat, PageHeaderStat, PageHeaderStat];
}) {
  return (
    <section className="page-head">
      <div className="container page-head-inner">
        <div className="page-head-copy">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" aria-hidden="true" />
            {eyebrow}
          </span>
          <h1 className="page-title">{title}</h1>
          <p className="section-intro">{intro}</p>
        </div>

        <div className="page-head-stats" aria-label="Module summary metrics">
          {stats.map((s) => (
            <div key={s.label} className="page-head-stat">
              <span className="page-head-stat-val">{s.value}</span>
              <span className="page-head-stat-lbl">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

