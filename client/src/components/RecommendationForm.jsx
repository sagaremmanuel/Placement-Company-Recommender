import { useEffect, useMemo, useState } from 'react';

const departments = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL'];
const interestsOptions = ['AI', 'Web Dev', 'Core Engineering', 'Data Science', 'Cloud', 'Cybersecurity', 'Mobile Dev'];
const experienceOptions = ['Beginner', 'Intermediate', 'Advanced'];
const companyTypes = ['Any', 'Startup', 'MNC', 'Product-based', 'Service-based'];

const departmentSkillsMap = {
  CSE: ['Java', 'Python', 'C++', 'React', 'Node.js', 'SQL', 'Machine Learning', 'AWS', 'Docker', 'Data Structures'],
  IT: ['Java', 'Python', 'React', 'Node.js', 'SQL', 'Cloud Computing', 'Linux', 'API Development', 'Testing'],
  ECE: ['Embedded C', 'Microcontrollers', 'Digital Electronics', 'VLSI', 'Signals and Systems', 'Python', 'MATLAB'],
  EEE: ['Power Systems', 'Electrical Machines', 'Control Systems', 'PLC', 'Embedded C', 'MATLAB', 'Circuit Analysis'],
  MECH: ['AutoCAD', 'SolidWorks', 'Thermodynamics', 'Manufacturing', 'ANSYS', 'Mechanics', 'Quality Control'],
  CIVIL: ['AutoCAD', 'Structural Analysis', 'Surveying', 'Estimation', 'Project Management', 'STAAD Pro', 'Construction Planning'],
};

const RecommendationForm = ({ onSubmit, loading, onProfileSave }) => {
  const [form, setForm] = useState({
    name: '',
    email: '',
    department: 'CSE',
    skills: ['Java', 'SQL'],
    interests: ['AI'],
    experienceLevel: 'Beginner',
    preferredCompanyType: 'Any',
    topN: 6,
  });

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const availableSkills = useMemo(
    () => departmentSkillsMap[form.department] || departmentSkillsMap.CSE,
    [form.department]
  );

  useEffect(() => {
    setForm((prev) => {
      const filtered = prev.skills.filter((skill) => availableSkills.includes(skill));
      return {
        ...prev,
        skills: filtered.length ? filtered : availableSkills.slice(0, 2),
      };
    });
  }, [availableSkills]);

  const toggleInArray = (key, item) => {
    setForm((prev) => {
      const has = prev[key].includes(item);
      return {
        ...prev,
        [key]: has ? prev[key].filter((value) => value !== item) : [...prev[key], item],
      };
    });
  };

  return (
    <section className="panel-shell">
      <div className="section-header">
        <p className="section-kicker">Profile</p>
        <h2 className="section-title">Build your signal</h2>
      </div>
      <p className="section-muted">Keep it minimal. The model only needs a clean snapshot of your skills and targets.</p>

      <div className="grid gap-3 sm:grid-cols-2">
        <input className="field" placeholder="Name" value={form.name} onChange={(event) => updateField('name', event.target.value)} />
        <input className="field" placeholder="Email" value={form.email} onChange={(event) => updateField('email', event.target.value)} />
      </div>

      <div>
        <label className="field-label">Department</label>
        <select className="field" value={form.department} onChange={(event) => updateField('department', event.target.value)}>
          {departments.map((dept) => (
            <option key={dept}>{dept}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="field-label">Skills</label>
        <p className="field-hint">Showing skills for {form.department} only</p>
        <div className="chip-row">
          {availableSkills.map((skill) => {
            const selected = form.skills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                onClick={() => toggleInArray('skills', skill)}
                className={`chip ${selected ? 'chip-selected' : ''}`}
              >
                {skill}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="field-label">Interests</label>
        <div className="chip-row">
          {interestsOptions.map((item) => {
            const selected = form.interests.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggleInArray('interests', item)}
                className={`chip ${selected ? 'chip-selected' : ''}`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="field-label">Experience</label>
          <select className="field" value={form.experienceLevel} onChange={(event) => updateField('experienceLevel', event.target.value)}>
            {experienceOptions.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label">Company Type</label>
          <select className="field" value={form.preferredCompanyType} onChange={(event) => updateField('preferredCompanyType', event.target.value)}>
            {companyTypes.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label">Top N</label>
          <input className="field" type="number" min="3" max="10" value={form.topN} onChange={(event) => updateField('topN', Number(event.target.value))} />
        </div>
      </div>

      <div className="action-row">
        <button type="button" className="btn-primary" disabled={loading} onClick={() => onSubmit(form)}>
          {loading ? 'Optimizing...' : 'Run GA Recommendation'}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => onProfileSave(form)}
        >
          Save Profile
        </button>
      </div>
    </section>
  );
};

export default RecommendationForm;
