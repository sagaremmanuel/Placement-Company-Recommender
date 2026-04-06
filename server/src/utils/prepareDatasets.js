import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parse } from 'csv-parse/sync';
import { customCompanies } from './customDataset.js';
import { loadIndianEngineeringDataset } from './engineeringDataset.js';
import { normalizeArray, toTitleCase } from './normalizers.js';
import { saveCompanies } from './dataStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../../');
const rawDir = path.join(rootDir, 'data/raw');
const processedDir = path.join(rootDir, 'data/processed');
const datasetCountryFilter = (process.env.DATASET_COUNTRY_FILTER || '').trim().toLowerCase();
const includeCustomDataset = String(process.env.INCLUDE_CUSTOM_DATASET || 'false').toLowerCase() === 'true';

const normalizeDifficulty = (value = '') => {
  const normalized = String(value ?? '').toLowerCase();
  if (normalized.includes('hard') || normalized.includes('high')) return 'Hard';
  if (normalized.includes('easy') || normalized.includes('low')) return 'Easy';
  return 'Medium';
};

const normalizeCompanyType = (value = '') => {
  const normalized = String(value ?? '').toLowerCase();
  if (normalized.includes('startup')) return 'Startup';
  if (normalized.includes('product')) return 'Product-based';
  if (normalized.includes('service')) return 'Service-based';
  return 'MNC';
};

const departmentRoleHints = {
  cse: ['software', 'developer', 'backend', 'frontend', 'full stack', 'ml', 'ai', 'data', 'devops'],
  it: ['software', 'support', 'it', 'infrastructure', 'cloud', 'qa', 'testing'],
  ece: ['embedded', 'electronics', 'vlsi', 'signal', 'communication', 'firmware'],
  eee: ['power', 'electrical', 'control', 'automation', 'plc', 'grid'],
  mech: ['mechanical', 'manufacturing', 'production', 'cad', 'design', 'automotive', 'thermo'],
  civil: ['civil', 'construction', 'site', 'structural', 'survey', 'estimation'],
};

const departmentSkillHints = {
  cse: ['python', 'java', 'node', 'react', 'sql', 'machine learning', 'dsa', 'aws'],
  it: ['cloud', 'linux', 'api', 'testing', 'sql', 'network'],
  ece: ['embedded', 'microcontroller', 'digital electronics', 'vlsi', 'matlab'],
  eee: ['power systems', 'electrical machines', 'control systems', 'plc'],
  mech: ['autocad', 'solidworks', 'mechanics', 'manufacturing', 'ansys'],
  civil: ['staad', 'surveying', 'structural analysis', 'construction', 'estimation'],
};

const inferDepartments = (roleValue, skillsValue, currentDepartments) => {
  if (currentDepartments.length) return currentDepartments;

  const role = String(roleValue || '').toLowerCase();
  const skills = normalizeArray(skillsValue);
  const inferred = new Set();

  for (const [department, hints] of Object.entries(departmentRoleHints)) {
    if (hints.some((hint) => role.includes(hint))) inferred.add(department);
  }

  for (const [department, hints] of Object.entries(departmentSkillHints)) {
    if (hints.some((hint) => skills.some((skill) => skill.includes(hint)))) inferred.add(department);
  }

  if (!inferred.size) {
    inferred.add('cse');
    inferred.add('it');
  }

  return [...inferred];
};

const buildLocation = (row) =>
  [
    row.location,
    row.Location,
    row.city,
    row.City,
    row.state,
    row.State,
    row.country,
    row.Country,
  ]
    .filter(Boolean)
    .map((value) => String(value).trim())
    .join(', ');

const inferCountry = (row, locationValue) => {
  const explicit = row.country || row.Country;
  if (explicit) return String(explicit).trim();
  if (/(^|[^a-z])india([^a-z]|$)/i.test(String(locationValue || ''))) return 'India';
  return '';
};

const mapRawRowToCompany = (row) => {
  const company_name =
    row.company_name || row.company || row.employer || row.Company || row.CompanyName || '';

  const required_skills =
    normalizeArray(
      row.required_skills || row.skills || row.Skills || row.skillset || row.technical_skills || ''
    ) || [];

  const preferred_departments_raw =
    normalizeArray(
      row.eligible_branches ||
        row.preferred_departments ||
        row.department ||
        row.branch ||
        row.Department ||
        row.stream ||
        ''
    ) || [];

  const role = row.role || row.job_role || row.position || row.Role || 'Graduate Engineer Trainee';

  const difficulty = normalizeDifficulty(
    row.difficulty || row.selection_difficulty || row.level || 'Medium'
  );

  const packageValue = Number(
    row.package ||
      row.salary ||
      row.ctc ||
      row.Package ||
      row.salary_lpa ||
      row.package_lpa ||
      row.packageLpa ||
      6
  );

  const company_type = normalizeCompanyType(row.company_type || row.type || row.CompanyType || 'MNC');

  const interests = normalizeArray(row.interests || row.domain || row.area || role);
  const location = buildLocation(row);
  const country = inferCountry(row, location);
  const preferred_departments = inferDepartments(role, required_skills, preferred_departments_raw);

  if (!company_name) return null;

  return {
    company_name: toTitleCase(company_name),
    required_skills,
    preferred_departments,
    role: toTitleCase(role),
    difficulty,
    package: Number.isFinite(packageValue) ? packageValue : 6,
    company_type,
    interests,
    location,
    country,
    source: 'external',
  };
};

const matchesCountryFilter = (company) => {
  if (!datasetCountryFilter) return true;

  const country = String(company.country || '').toLowerCase().trim();
  if (country && country === datasetCountryFilter) return true;

  const location = String(company.location || '').toLowerCase();
  if (!location) return false;

  const escaped = datasetCountryFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const asWord = new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`, 'i');
  return asWord.test(location);
};

const findFilesRecursive = async (dir) => {
  const files = [];
  const pending = [dir];

  while (pending.length > 0) {
    const currentDir = pending.pop();
    const dirents = await fs.promises.readdir(currentDir, { withFileTypes: true });

    for (const entry of dirents) {
      const resolved = path.resolve(currentDir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        pending.push(resolved);
      } else {
        files.push(resolved);
      }
    }
  }

  return files;
};

const parseCsvFile = async (filePath) => {
  const raw = await fs.promises.readFile(filePath, 'utf-8');
  return parse(raw, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
  });
};

const parseJsonFile = async (filePath) => {
  const raw = await fs.promises.readFile(filePath, 'utf-8');
  const data = JSON.parse(raw);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.companies)) return data.companies;
  return [];
};

const collectRawCompanies = async () => {
  try {
    const engineeringDatasetCompanies = await loadIndianEngineeringDataset();
    if (engineeringDatasetCompanies.length > 0) {
      return engineeringDatasetCompanies;
    }

    await fs.promises.mkdir(rawDir, { recursive: true });
    const files = await findFilesRecursive(rawDir);
    const validFiles = files.filter((file) => /\.(csv|json)$/i.test(file));

    const rows = [];
    for (const filePath of validFiles) {
      if (filePath.includes('custom_companies.json')) continue;
      if (filePath.endsWith('.csv')) {
        const parsed = await parseCsvFile(filePath);
        for (const item of parsed) rows.push(item);
      } else if (filePath.endsWith('.json')) {
        const parsed = await parseJsonFile(filePath);
        for (const item of parsed) rows.push(item);
      }
    }

    return rows.map(mapRawRowToCompany).filter(Boolean);
  } catch (error) {
    console.warn('Raw data parsing failed, falling back to the Indian engineering dataset:', error.message);
    return await loadIndianEngineeringDataset();
  }
};

const dedupeCompanies = (companies) => {
  const map = new Map();

  companies.forEach((company) => {
    const key = `${company.company_name.toLowerCase()}-${company.role.toLowerCase()}`;
    if (!map.has(key)) {
      map.set(key, company);
    }
  });

  return [...map.values()];
};

const run = async () => {
  const externalCompanies = (await collectRawCompanies()).filter(matchesCountryFilter);
  const custom = includeCustomDataset
    ? customCompanies.map((company) => ({ ...company, source: 'custom' }))
    : [];
  const merged = dedupeCompanies([...externalCompanies, ...custom]);

  await fs.promises.mkdir(processedDir, { recursive: true });
  const processedPath = path.join(processedDir, 'companies.processed.json');
  const runtimePath = path.join(processedDir, 'companies.db.json');
  await fs.promises.writeFile(processedPath, JSON.stringify(merged, null, 2));
  await fs.promises.writeFile(runtimePath, JSON.stringify(merged, null, 2));
  await saveCompanies(merged);

  console.log(`Prepared ${merged.length} companies into local JSON datastore.`);
  console.log(`Included custom dataset: ${includeCustomDataset ? 'yes' : 'no'}`);
  if (datasetCountryFilter) {
    console.log(`Applied country filter: ${datasetCountryFilter}`);
  }
  console.log(`Processed data saved to ${processedPath}`);
  console.log(`Runtime data saved to ${runtimePath}`);
  process.exit(0);
};

run().catch((error) => {
  console.error('Dataset preparation failed:', error);
  process.exit(1);
});
