const ProgressBar = ({ value }) => (
  <div className="progress-track">
    <div className="progress-fill" style={{ width: `${value}%` }} />
  </div>
);

const RecommendationsPanel = ({ result }) => {
  if (!result) {
    return (
      <section className="panel-shell">
        <div className="section-header">
          <p className="section-kicker">Recommendations</p>
          <h2 className="section-title">Your ranked companies will appear here</h2>
        </div>
        <p className="section-muted">
          Fill your profile and run the genetic algorithm to see the most relevant placements.
        </p>
      </section>
    );
  }

  return (
    <section className="panel-shell">
      <div className="section-header">
        <p className="section-kicker">Recommendations</p>
        <h2 className="section-title">Selected companies</h2>
      </div>

      <div className="recommendation-grid">
        {result.recommendations.map((company) => (
          <article key={`${company.company_name}-${company.role}`} className="recommendation-card h-full">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="company-title">{company.company_name}</h4>
                <p className="company-meta">
                  {company.role} • {company.company_type} • {company.package} LPA
                </p>
              </div>
              <span className="match-pill">{company.matchPercentage}%</span>
            </div>

            <ProgressBar value={company.matchPercentage} />

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <p className="section-inline-title">Why recommended</p>
                <ul className="list-disc space-y-1 pl-5 text-neutral-600 dark:text-neutral-300">
                  {company.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="section-inline-title">Skill gap analysis</p>
                <p className="text-neutral-600 dark:text-neutral-300">
                  {company.missingSkills.length ? company.missingSkills.join(', ') : 'No major skill gaps for this role.'}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="subsection-grid">
        <div className="subsection-card h-full">
          <h4 className="subsection-title">Skill Roadmap</h4>
          <ul className="mt-3 space-y-2 text-sm text-neutral-600 dark:text-neutral-300">
            {result.roadmap.map((item) => (
              <li key={item.skill}>
                <span className="font-medium">{item.skill}</span> (priority {item.priority}) — {item.suggestion}
              </li>
            ))}
          </ul>
        </div>

        <div className="subsection-card h-full">
          <h4 className="subsection-title">Resume Tips</h4>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-neutral-600 dark:text-neutral-300">
            {result.resumeTips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default RecommendationsPanel;
