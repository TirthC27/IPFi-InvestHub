import axios from 'axios';
import FormData from 'form-data';
import { config } from './env';

// Pinata API endpoints
const PINATA_API_URL = 'https://api.pinata.cloud';

// Create axios instance for Pinata
export const pinataApi = axios.create({
  baseURL: PINATA_API_URL,
  headers: {
    pinata_api_key: config.pinata.apiKey,
    pinata_secret_api_key: config.pinata.secretKey,
  },
});

// Alternative: JWT-based axios instance
export const pinataJwtApi = axios.create({
  baseURL: PINATA_API_URL,
  headers: {
    Authorization: `Bearer ${config.pinata.jwt}`,
  },
});

// Pinata configuration object
export const pinataConfig = {
  apiKey: config.pinata.apiKey,
  secretKey: config.pinata.secretKey,
  jwt: config.pinata.jwt,
  gateway: config.pinata.gateway,
  
  // Helper to get full IPFS URL
  getIpfsUrl: (cid: string): string => {
    return `${config.pinata.gateway}/${cid}`;
  },
  
  // Helper to create pin metadata
  createPinMetadata: (name: string, keyvalues?: Record<string, string>) => {
    return {
      name,
      keyvalues: keyvalues || {},
    };
  },
};

export default pinataConfig;
