import { useState } from 'react';
import RecommendationForm from './components/RecommendationForm';
import RecommendationsPanel from './components/RecommendationsPanel';
import ThemeToggle from './components/ThemeToggle';
import { useTheme } from './context/ThemeContext';
import { fetchRecommendations, saveProfile } from './services/api';

const MetricCard = ({ label, value, hint }) => (
  <div className="metric-card">
    <p className="metric-label">{label}</p>
    <p className="metric-value">{value}</p>
    <p className="metric-hint">{hint}</p>
  </div>
);

const AnalysisBlock = ({ result, loading }) => {
  if (loading) {
    return (
      <section className="panel-shell">
        <div className="section-header">
          <p className="section-kicker">Analysis</p>
          <h2 className="section-title">Compiling match intelligence</h2>
        </div>
        <p className="section-muted">The GA is evaluating company fit, role overlap, and skill gaps.</p>
      </section>
    );
  }

  if (!result) {
    return (
      <section className="panel-shell">
        <div className="section-header">
          <p className="section-kicker">Analysis</p>
          <h2 className="section-title">A calm overview before you run the model</h2>
        </div>
        <p className="section-muted">
          Once you submit your profile, this panel shows the recommendation spread, top match, and GA settings.
        </p>
        <div className="analysis-grid mt-6">
          <MetricCard label="Top match" value="--" hint="Waiting for recommendations" />
          <MetricCard label="Recommended" value="0" hint="No companies yet" />
          <MetricCard label="Genome" value="--" hint="Population and mutation values appear here" />
        </div>
      </section>
    );
  }

  const topMatch = result.recommendations?.[0]?.matchPercentage ?? 0;
  const averageMatch = result.recommendations?.length
    ? Math.round(
        result.recommendations.reduce((sum, item) => sum + item.matchPercentage, 0) /
          result.recommendations.length
      )
    : 0;

  return (
    <section className="panel-shell">
      <div className="section-header">
        <p className="section-kicker">Analysis</p>
        <h2 className="section-title">A minimal view of the recommendation signal</h2>
      </div>

      <div className="analysis-grid">
        <MetricCard label="Top match" value={`${topMatch}%`} hint="Best aligned company" />
        <MetricCard label="Average fit" value={`${averageMatch}%`} hint="Spread across the chosen set" />
        <MetricCard label="Recommendations" value={result.recommendations?.length ?? 0} hint="Companies in the final set" />
        <MetricCard label="GA cycles" value={result.gaStats?.generations ?? '--'} hint="Optimization passes used" />
      </div>

      <div className="analysis-note">
        <div>
          <p className="analysis-label">Fitness model</p>
          <p className="analysis-copy">
            Skills, interests, department alignment, experience level, and company type are blended into one weighted score.
          </p>
        </div>
        <div className="analysis-stats">
          <span>Population {result.gaStats?.populationSize ?? '--'}</span>
          <span>Mutation {result.gaStats?.mutationRate ?? '--'}</span>
          <span>Chromosome {result.gaStats?.chromosomeSize ?? '--'}</span>
        </div>
      </div>
    </section>
  );
};

const App = () => {
  const { theme } = useTheme();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleRecommend = async (payload) => {
    try {
      setLoading(true);
      setMessage('');
      const data = await fetchRecommendations(payload);
      setResult(data);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to fetch recommendations');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (payload) => {
    try {
      await saveProfile(payload);
      setMessage('Profile saved successfully');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to save profile');
    }
  };

  return (
    <main className="app-shell">
      <div className="page-frame">
        <header className="hero-shell">
          <div className="hero-copy">
            <p className="section-kicker">Placement recommender</p>
            <h1 className="hero-title">Placement Company Recommendation</h1>
            <p className="hero-subtitle">
              Smart placement recommendations for engineering students, in seconds.
            </p>
          </div>

          <div className="hero-actions">
            <span className="status-chip">{theme === 'light' ? 'Light surface' : 'Dark surface'}</span>
            <ThemeToggle />
          </div>
        </header>

        <section className="hero-metrics">
          <MetricCard label="Dataset" value="700" hint="Indian engineering companies" />
          <MetricCard label="Output" value="Top N" hint="Ranked by genetic fitness" />
          <MetricCard label="Flow" value="Fast" hint="Profile to analysis to results" />
        </section>

        {message && (
          <div className="message-shell">
            {message}
          </div>
        )}

        <section className="content-grid">
          <RecommendationForm onSubmit={handleRecommend} loading={loading} onProfileSave={handleSaveProfile} />

          <div className="right-rail">
            <AnalysisBlock result={result} loading={loading} />
          </div>
        </section>

        <section className="recommendations-section">
          <RecommendationsPanel result={result} />
        </section>
      </div>
    </main>
  );
};

export default App;
