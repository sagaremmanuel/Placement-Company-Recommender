import { getCompanies } from '../utils/dataStore.js';

export const listCompanies = async (req, res, next) => {
  try {
    const companies = await getCompanies();
    companies.sort((a, b) => b.package - a.package);
    return res.json(companies);
  } catch (error) {
    return next(error);
  }
};
