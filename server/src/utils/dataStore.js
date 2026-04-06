import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../../');
const processedDir = path.join(rootDir, 'data/processed');
const companiesPath = path.join(processedDir, 'companies.db.json');
const profilesPath = path.join(processedDir, 'profiles.db.json');

const ensureFile = async (filePath, defaultValue) => {
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.promises.access(filePath);
  } catch {
    await fs.promises.writeFile(filePath, JSON.stringify(defaultValue, null, 2));
  }
};

const readJson = async (filePath, defaultValue) => {
  await ensureFile(filePath, defaultValue);
  const raw = await fs.promises.readFile(filePath, 'utf-8');
  try {
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
};

const writeJson = async (filePath, value) => {
  await ensureFile(filePath, Array.isArray(value) ? [] : {});
  await fs.promises.writeFile(filePath, JSON.stringify(value, null, 2));
};

export const getCompanies = async () => readJson(companiesPath, []);

export const saveCompanies = async (companies) => {
  await writeJson(companiesPath, companies);
};

export const getProfiles = async () => readJson(profilesPath, []);

export const upsertProfile = async (profile) => {
  const profiles = await getProfiles();
  const index = profiles.findIndex((item) => item.email === profile.email);
  const now = new Date().toISOString();

  const normalized = {
    ...profile,
    updatedAt: now,
    createdAt: index >= 0 ? profiles[index].createdAt : now,
  };

  if (index >= 0) profiles[index] = normalized;
  else profiles.push(normalized);

  await writeJson(profilesPath, profiles);
  return normalized;
};

export const getProfileByEmail = async (email) => {
  const profiles = await getProfiles();
  return profiles.find((profile) => profile.email === email) || null;
};
