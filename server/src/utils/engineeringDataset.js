import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { normalizeArray, toTitleCase } from './normalizers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../../');

const datasetPathCandidates = [
  path.join(rootDir, 'indian_engineering_dataset_700.json'),
  path.join(rootDir, 'data/raw/indian_engineering_dataset_700.json'),
];

const serviceBasedCompanyHints = [
  'infosys',
  'wipro',
  'tech mahindra',
  'tcs',
  'tata consultancy services',
  'accenture',
  'cognizant',
  'deloitte',
  'capgemini',
  'hcl',
  'mindtree',
  'ltimindtree',
  'l&t',
];

const productBasedCompanyHints = [
  'freshworks',
  'razorpay',
  'flipkart',
  'myntra',
  'swiggy',
  'zomato',
  'phonepe',
  'paytm',
  'zoho',
  'browserstack',
  'meesho',
  'cred',
  'dream11',
  'atlassian',
  'adobe',
  'microsoft',
  'google',
  'amazon',
  'oracle',
  'ibm',
];

const normalizeDifficulty = (value = '') => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value <= 4) return 'Easy';
    if (value <= 7) return 'Medium';
    return 'Hard';
  }

  const normalized = String(value ?? '').toLowerCase();
  if (normalized.includes('hard') || normalized.includes('high')) return 'Hard';
  if (normalized.includes('easy') || normalized.includes('low')) return 'Easy';

  const numericValue = Number(normalized);
  if (Number.isFinite(numericValue)) {
    if (numericValue <= 4) return 'Easy';
    if (numericValue <= 7) return 'Medium';
    return 'Hard';
  }

  return 'Medium';
};

const normalizeCompanyType = (companyName = '', explicitType = '') => {
  const normalizedExplicitType = String(explicitType ?? '').trim().toLowerCase();
  if (normalizedExplicitType.includes('startup')) return 'Startup';
  if (normalizedExplicitType.includes('product')) return 'Product-based';
  if (normalizedExplicitType.includes('service')) return 'Service-based';

  const normalizedCompanyName = String(companyName ?? '').trim().toLowerCase();
  if (productBasedCompanyHints.some((hint) => normalizedCompanyName.includes(hint))) {
    return 'Product-based';
  }

  if (serviceBasedCompanyHints.some((hint) => normalizedCompanyName.includes(hint))) {
    return 'Service-based';
  }

  return 'MNC';
};

const mapEngineeringRowToCompany = (row) => {
  const companyName = row.company || row.company_name || row.Company || row.CompanyName || '';
  if (!companyName) return null;

  const role = row.role || row.job_role || row.position || row.Role || 'Graduate Engineer Trainee';
  const requiredSkills =
    normalizeArray(
      row.required_skills || row.skills || row.Skills || row.skillset || row.technical_skills || ''
    ) || [];

  const preferredDepartments =
    normalizeArray(
      row.eligible_branches ||
        row.preferred_departments ||
        row.department ||
        row.branch ||
        row.Department ||
        row.stream ||
        ''
    ) || [];

  const packageValue = Number(
    row.package_lpa ||
      row.packageLpa ||
      row.package ||
      row.salary ||
      row.ctc ||
      row.Package ||
      row.salary_lpa ||
      6
  );

  const companyType = normalizeCompanyType(
    companyName,
    row.company_type || row.type || row.CompanyType || ''
  );

  return {
    company_name: toTitleCase(companyName),
    required_skills: requiredSkills,
    preferred_departments: preferredDepartments,
    role: toTitleCase(role),
    difficulty: normalizeDifficulty(row.difficulty || row.selection_difficulty || row.level || 'Medium'),
    package: Number.isFinite(packageValue) ? packageValue : 6,
    company_type: companyType,
    interests: normalizeArray(row.interests || row.domain || row.area || role),
    location: '',
    country: String(row.country || row.Country || '').trim(),
    source: 'indian_engineering_dataset_700',
  };
};

export const loadIndianEngineeringDataset = async () => {
  for (const candidatePath of datasetPathCandidates) {
    try {
      await fs.promises.access(candidatePath);
      const raw = await fs.promises.readFile(candidatePath, 'utf-8');
      const data = JSON.parse(raw);

      if (!Array.isArray(data)) return [];

      return data.map(mapEngineeringRowToCompany).filter(Boolean);
    } catch {
      continue;
    }
  }

  return [];
};
