import app from './app';
import { config } from './config/env';
import { setupEventListeners } from './events/listener';

const PORT = config.port;

// Start server
const server = app.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════════════════════════╗
  ║                                                           ║
  ║     🚀 IPFi Platform Backend                              ║
  ║                                                           ║
  ║     Server running on port ${PORT}                          ║
  ║     Environment: ${config.nodeEnv}                       ║
  ║                                                           ║
  ║     Endpoints:                                            ║
  ║     - POST /api/upload/content                            ║
  ║     - POST /api/ai/license                                ║
  ║     - POST /api/mint                                      ║
  ║     - POST /api/invest/buy                                ║
  ║     - POST /api/remix                                     ║
  ║     - POST /api/payout/distribute                         ║
  ║                                                           ║
  ╚═══════════════════════════════════════════════════════════╝
  `);

  // Setup blockchain event listeners
  if (config.contracts.crewNFT) {
    setupEventListeners();
    console.log('  📡 Blockchain event listeners initialized\n');
  } else {
    console.log('  ⚠️  Contract addresses not configured - skipping event listeners\n');
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export default server;
