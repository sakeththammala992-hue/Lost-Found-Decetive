import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env, getAiConfigStatus } from './config/env.js';

async function start() {
  try {
    await connectDB();
    const app = createApp();
    const server = app.listen(env.port, () => {
      const ai = getAiConfigStatus();
      console.log(`Server listening on http://localhost:${env.port}`);
      console.log(`AI Provider Status: ${ai.message}`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(
          `Port ${env.port} is already in use by another process. Stop the existing backend server or change PORT in backend/.env.`
        );
        process.exit(1);
      }
      console.error('Server error:', err.message);
      process.exit(1);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
