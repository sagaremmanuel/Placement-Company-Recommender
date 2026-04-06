import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import recommendationRoutes from './routes/recommendationRoutes.js';
import companyRoutes from './routes/companyRoutes.js';

const app = express();

app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', recommendationRoutes);
app.use('/api', companyRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
  });
});

const port = process.env.PORT || 5000;

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
