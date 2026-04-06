import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import { exec as execCb } from 'child_process';
import axios from 'axios';

const exec = promisify(execCb);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../../');
const rawDir = path.join(rootDir, 'data/raw/downloads');

const ensureDir = async () => {
  await fs.promises.mkdir(rawDir, { recursive: true });
};

const downloadFromUrl = async (url, targetName) => {
  const outputPath = path.join(rawDir, targetName);
  const response = await axios.get(url, { responseType: 'stream' });

  const writer = fs.createWriteStream(outputPath);
  response.data.pipe(writer);

  return new Promise((resolve, reject) => {
    writer.on('finish', () => resolve(outputPath));
    writer.on('error', reject);
  });
};

const tryKaggleDownload = async () => {
  const dataset = process.env.KAGGLE_DATASET;
  const zipName = process.env.KAGGLE_ZIP || 'dataset.zip';

  if (!dataset) return { ok: false, reason: 'KAGGLE_DATASET not configured' };

  const command = `kaggle datasets download -d ${dataset} -p \"${rawDir}\" --force`;

  try {
    await exec(command);
    return { ok: true, files: [path.join(rawDir, zipName)] };
  } catch (error) {
    return {
      ok: false,
      reason: `Kaggle download failed. Ensure Kaggle CLI is installed and ~/.kaggle/kaggle.json exists. ${error.message}`,
    };
  }
};

const fallbackSources = [
  {
    url: 'https://raw.githubusercontent.com/mwaskom/seaborn-data/master/iris.csv',
    fileName: 'iris_sample.csv',
  },
  {
    url: 'https://raw.githubusercontent.com/selva86/datasets/master/BostonHousing.csv',
    fileName: 'auxiliary_sample.csv',
  },
  {
    url: 'https://raw.githubusercontent.com/mwaskom/seaborn-data/master/tips.csv',
    fileName: 'tips_sample.csv',
  },
];

const downloadFallbacks = async () => {
  const downloaded = [];
  for (const source of fallbackSources) {
    try {
      const filePath = await downloadFromUrl(source.url, source.fileName);
      downloaded.push(filePath);
    } catch (error) {
      console.warn(`Failed to download ${source.url}: ${error.message}`);
    }
  }
  return downloaded;
};

const run = async () => {
  await ensureDir();

  const kaggleResult = await tryKaggleDownload();
  if (kaggleResult.ok) {
    console.log('Kaggle dataset downloaded into data/raw/downloads');
    return;
  }

  console.warn(kaggleResult.reason);
  const fallback = await downloadFallbacks();

  if (!fallback.length) {
    console.log('No remote datasets downloaded. Use local CSV/JSON under data/raw and run dataset:prepare.');
    return;
  }

  console.log('Fallback datasets downloaded:');
  fallback.forEach((filePath) => console.log(`- ${filePath}`));
};

run().catch((error) => {
  console.error('Dataset download failed:', error.message);
  process.exit(1);
});
