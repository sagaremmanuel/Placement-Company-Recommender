import 'dotenv/config';
import { customCompanies } from './customDataset.js';
import { loadIndianEngineeringDataset } from './engineeringDataset.js';
import { saveCompanies } from './dataStore.js';

const run = async () => {
  const engineeringCompanies = await loadIndianEngineeringDataset();
  const companies = engineeringCompanies.length
    ? engineeringCompanies
    : customCompanies.map((item) => ({ ...item, source: 'custom' }));

  await saveCompanies(companies);
  console.log(
    `Seeded ${companies.length} companies from ${engineeringCompanies.length ? 'indian_engineering_dataset_700' : 'custom'} dataset.`
  );
  process.exit(0);
};

run().catch((error) => {
  console.error('Seeding failed:', error.message);
  process.exit(1);
});
