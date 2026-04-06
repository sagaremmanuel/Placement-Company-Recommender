import { Router } from 'express';
import { listCompanies } from '../controllers/companyController.js';

const router = Router();

router.get('/companies', listCompanies);

export default router;
