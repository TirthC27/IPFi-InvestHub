import express from 'express';
import cors from 'cors';

// Import routes
import uploadRoutes from './routes/upload.routes';
import aiRoutes from './routes/ai.routes';
import mintRoutes from './routes/mint.routes';
import investRoutes from './routes/invest.routes';
import remixRoutes from './routes/remix.routes';
import payoutRoutes from './routes/payout.routes';

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// API Routes
app.use('/api/upload', uploadRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/mint', mintRoutes);
app.use('/api/invest', investRoutes);
app.use('/api/remix', remixRoutes);
app.use('/api/payout', payoutRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

export default app;
