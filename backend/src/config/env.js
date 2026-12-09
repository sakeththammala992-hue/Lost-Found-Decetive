import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiVisionModel: process.env.GEMINI_VISION_MODEL || 'gemini-2.5-flash',
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL || 'text-embedding-004',
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  openaiEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
  smtpHost: process.env.SMTP_HOST?.trim() || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER?.trim() || '',
  smtpPass: process.env.SMTP_PASS?.trim() || '',
  smtpFrom: process.env.SMTP_FROM || 'Lost & Found Detective <noreply@lostfounddetective.ai>',
};

export function getAiConfigStatus() {
  if (env.geminiApiKey) {
    return {
      configured: true,
      provider: 'gemini',
      visionModel: env.geminiVisionModel,
      embeddingModel: env.geminiEmbeddingModel,
      message: `Connected to Google Gemini (${env.geminiVisionModel}) for Vision, Embeddings, and Multi-Agent reasoning.`,
    };
  }
  if (env.openaiApiKey) {
    return {
      configured: true,
      provider: 'openai',
      visionModel: env.openaiModel,
      embeddingModel: env.openaiEmbeddingModel,
      message: `Connected to OpenAI (${env.openaiModel}) for Vision, Embeddings, and Multi-Agent reasoning.`,
    };
  }
  return {
    configured: false,
    provider: 'none',
    visionModel: null,
    embeddingModel: null,
    message:
      'AI API key is not configured. Set GEMINI_API_KEY or OPENAI_API_KEY in backend/.env to enable live AI image recognition, vector embeddings, and LLM-generated ownership verification.',
  };
}
