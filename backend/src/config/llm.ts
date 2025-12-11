import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from './env';

// Initialize Gemini client
const genAI = new GoogleGenerativeAI(config.gemini.apiKey);
export const geminiModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// LLM configuration
export const llmConfig = {
  model: 'gemini-2.5-flash',
  maxTokens: 2000,
  temperature: 0.7,

  // System prompts for different tasks
  prompts: {
    licenseGeneration: `You are an expert IP license generator for a decentralized content platform. 
Your task is to generate comprehensive, legally-sound licenses for creative content.
Generate both human-readable license text and machine-readable JSON.
Consider the content type, intended use cases, and creator preferences.
Be specific about remix rights, commercial use, attribution requirements, and revenue sharing.`,

    contentAnalysis: `You are a content analyst for an IP platform. 
Analyze the provided content metadata and suggest appropriate licensing terms.
Consider the content type, potential use cases, and industry standards.`,

    metadataGeneration: `You are a metadata specialist for digital content.
Generate comprehensive, SEO-friendly metadata for the provided content.
Include relevant tags, categories, and descriptions.`,
  },

  // License templates
  licenseTemplates: {
    openRemix: {
      remixAllowed: true,
      creditRequired: true,
      commercialAllowed: true,
      remixShareBps: 1500,
      platformFeeBps: 250,
    },
    creditOnly: {
      remixAllowed: true,
      creditRequired: true,
      commercialAllowed: false,
      remixShareBps: 0,
      platformFeeBps: 250,
    },
    noRemix: {
      remixAllowed: false,
      creditRequired: true,
      commercialAllowed: true,
      remixShareBps: 0,
      platformFeeBps: 250,
    },
    restrictive: {
      remixAllowed: false,
      creditRequired: true,
      commercialAllowed: false,
      remixShareBps: 0,
      platformFeeBps: 250,
    },
  },
};

// Helper functions for LLM operations
export const llmHelpers = {
  // Generate a chat completion using Gemini
  generateCompletion: async (
    systemPrompt: string,
    userPrompt: string,
    options?: { temperature?: number; maxTokens?: number }
  ) => {
    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;
    
    const result = await geminiModel.generateContent({
      contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
      generationConfig: {
        temperature: options?.temperature || llmConfig.temperature,
        maxOutputTokens: options?.maxTokens || llmConfig.maxTokens,
      },
    });

    return result.response.text() || '';
  },

  // Parse JSON from LLM response
  parseJsonResponse: <T>(response: string): T | null => {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/```json\n?([\s\S]*?)\n?```/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[1]) as T;
      }
      // Try direct parse
      return JSON.parse(response) as T;
    } catch {
      return null;
    }
  },
};

export default llmConfig;
