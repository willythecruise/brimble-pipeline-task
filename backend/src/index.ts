import express from 'express';
import cors from 'cors';
import deploymentsRouter from './routes/deployments.routes';
import path from 'path';

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/deployments', deploymentsRouter);

app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.listen(port, () => {
    console.log(`Backend API listening on port ${port}`);
});
