import { geminiModel, llmConfig, llmHelpers } from '../config/llm';

// License JSON schema
export interface LicenseJSON {
  remixAllowed: boolean;
  creditRequired: boolean;
  commercialAllowed: boolean;
  remixShareBps: number;
  platformFeeBps: number;
}

// Full license output
export interface GeneratedLicense {
  humanReadable: string;
  machineReadable: LicenseJSON;
  summary: string;
}

// Content analysis result
export interface ContentAnalysis {
  suggestedLicense: LicenseJSON;
  contentType: string;
  suggestedTags: string[];
  riskLevel: 'low' | 'medium' | 'high';
  recommendations: string[];
}

class AIService {
  // Generate license based on content and creator preferences
  async generateLicense(
    contentType: string,
    title: string,
    description: string,
    preferences: {
      allowRemix?: boolean;
      allowCommercial?: boolean;
      requireCredit?: boolean;
      remixSharePercent?: number;
    }
  ): Promise<GeneratedLicense> {
    const prompt = `Generate a comprehensive IP license for the following content:

Content Type: ${contentType}
Title: ${title}
Description: ${description}

Creator Preferences:
- Allow Remixes: ${preferences.allowRemix ?? true}
- Allow Commercial Use: ${preferences.allowCommercial ?? false}
- Require Credit/Attribution: ${preferences.requireCredit ?? true}
- Remix Revenue Share: ${preferences.remixSharePercent ?? 15}%

Generate both:
1. A human-readable license text (2-3 paragraphs, clear and professional)
2. A machine-readable JSON object with the following schema:
{
  "remixAllowed": boolean,
  "creditRequired": boolean,
  "commercialAllowed": boolean,
  "remixShareBps": number (basis points, e.g., 1500 = 15%),
  "platformFeeBps": 250
}

Also provide a one-sentence summary of the license.

Respond in JSON format:
{
  "humanReadable": "...",
  "machineReadable": {...},
  "summary": "..."
}`;

    try {
      const response = await llmHelpers.generateCompletion(
        llmConfig.prompts.licenseGeneration,
        prompt,
        { temperature: 0.5 }
      );

      const parsed = llmHelpers.parseJsonResponse<GeneratedLicense>(response);

      if (parsed) {
        return parsed;
      }

      // Fallback to template-based license
      return this.getTemplateLicense(preferences);
    } catch (error) {
      console.error('AI license generation failed:', error);
      return this.getTemplateLicense(preferences);
    }
  }

  // Template-based fallback license
  private getTemplateLicense(preferences: {
    allowRemix?: boolean;
    allowCommercial?: boolean;
    requireCredit?: boolean;
    remixSharePercent?: number;
  }): GeneratedLicense {
    const remixAllowed = preferences.allowRemix ?? true;
    const commercialAllowed = preferences.allowCommercial ?? false;
    const creditRequired = preferences.requireCredit ?? true;
    const remixShareBps = (preferences.remixSharePercent ?? 15) * 100;

    let humanReadable = `IPFi Content License Agreement\n\n`;

    humanReadable += `This license governs the use of the associated digital content on the IPFi platform.\n\n`;

    if (remixAllowed) {
      humanReadable += `REMIX RIGHTS: You are permitted to create derivative works (remixes) of this content. `;
      humanReadable += `Derivative creators must pay ${remixShareBps / 100}% of any revenue generated to the original creator(s). `;
    } else {
      humanReadable += `REMIX RIGHTS: Creation of derivative works is NOT permitted without explicit written consent. `;
    }

    if (commercialAllowed) {
      humanReadable += `\n\nCOMMERCIAL USE: Commercial use of this content is permitted. `;
    } else {
      humanReadable += `\n\nCOMMERCIAL USE: Commercial use of this content is NOT permitted. `;
    }

    if (creditRequired) {
      humanReadable += `\n\nATTRIBUTION: You must provide appropriate credit to the original creator(s) when using or sharing this content. `;
    }

    humanReadable += `\n\nPLATFORM FEE: A 2.5% platform fee applies to all transactions involving this content.`;

    const machineReadable: LicenseJSON = {
      remixAllowed,
      creditRequired,
      commercialAllowed,
      remixShareBps,
      platformFeeBps: 250,
    };

    const summary = `This content is ${remixAllowed ? 'remix-allowed' : 'remix-restricted'}, ${commercialAllowed ? 'commercial-allowed' : 'non-commercial'}, ${creditRequired ? 'requires attribution' : 'no attribution required'}.`;

    return {
      humanReadable,
      machineReadable,
      summary,
    };
  }

  // Analyze content and suggest license terms
  async analyzeContent(
    contentType: string,
    title: string,
    description: string,
    tags?: string[]
  ): Promise<ContentAnalysis> {
    const prompt = `Analyze the following content and suggest appropriate licensing terms:

Content Type: ${contentType}
Title: ${title}
Description: ${description}
${tags ? `Tags: ${tags.join(', ')}` : ''}

Based on industry standards and best practices, suggest:
1. Appropriate license terms (JSON format)
2. Content categorization
3. Additional relevant tags
4. Risk level assessment (low/medium/high)
5. Recommendations for the creator

Respond in JSON format:
{
  "suggestedLicense": {
    "remixAllowed": boolean,
    "creditRequired": boolean,
    "commercialAllowed": boolean,
    "remixShareBps": number,
    "platformFeeBps": 250
  },
  "contentType": "category",
  "suggestedTags": ["tag1", "tag2"],
  "riskLevel": "low|medium|high",
  "recommendations": ["recommendation1", "recommendation2"]
}`;

    try {
      const response = await llmHelpers.generateCompletion(
        llmConfig.prompts.contentAnalysis,
        prompt,
        { temperature: 0.5 }
      );

      const parsed = llmHelpers.parseJsonResponse<ContentAnalysis>(response);

      if (parsed) {
        return parsed;
      }
    } catch (error) {
      console.error('AI content analysis failed:', error);
    }

    // Fallback response
    return {
      suggestedLicense: {
        remixAllowed: true,
        creditRequired: true,
        commercialAllowed: false,
        remixShareBps: 1500,
        platformFeeBps: 250,
      },
      contentType: contentType || 'general',
      suggestedTags: tags || [],
      riskLevel: 'low',
      recommendations: [
        'Consider enabling remix to increase engagement',
        'Set clear attribution requirements',
      ],
    };
  }

  // Generate content metadata
  async generateMetadata(
    title: string,
    description: string,
    contentType: string
  ): Promise<{
    enhancedTitle: string;
    enhancedDescription: string;
    tags: string[];
    category: string;
  }> {
    const prompt = `Generate enhanced metadata for the following content:

Title: ${title}
Description: ${description}
Content Type: ${contentType}

Generate:
1. An enhanced, SEO-friendly title
2. An enhanced description (2-3 sentences)
3. Relevant tags (5-10)
4. Appropriate category

Respond in JSON format:
{
  "enhancedTitle": "...",
  "enhancedDescription": "...",
  "tags": ["tag1", "tag2", ...],
  "category": "..."
}`;

    try {
      const response = await llmHelpers.generateCompletion(
        llmConfig.prompts.metadataGeneration,
        prompt,
        { temperature: 0.7 }
      );

      const parsed = llmHelpers.parseJsonResponse<{
        enhancedTitle: string;
        enhancedDescription: string;
        tags: string[];
        category: string;
      }>(response);

      if (parsed) {
        return parsed;
      }
    } catch (error) {
      console.error('AI metadata generation failed:', error);
    }

    // Fallback
    return {
      enhancedTitle: title,
      enhancedDescription: description,
      tags: [],
      category: contentType,
    };
  }

  // Suggest remix share percentage based on content value
  async suggestRemixShare(
    originalTitle: string,
    originalDescription: string,
    remixTitle: string,
    remixDescription: string
  ): Promise<{
    suggestedShareBps: number;
    reasoning: string;
  }> {
    const prompt = `Analyze the relationship between an original work and its remix to suggest a fair revenue share:

Original Work:
Title: ${originalTitle}
Description: ${originalDescription}

Remix/Derivative Work:
Title: ${remixTitle}
Description: ${remixDescription}

Based on the apparent level of transformation and original contribution in the remix, suggest a fair revenue share percentage that should go to the original creator(s).

Consider:
- How much of the original is incorporated
- The level of transformation/new creative input
- Industry standards for derivative works

Respond in JSON format:
{
  "suggestedShareBps": number (basis points, e.g., 1500 = 15%),
  "reasoning": "explanation"
}`;

    try {
      const response = await llmHelpers.generateCompletion(
        llmConfig.prompts.contentAnalysis,
        prompt,
        { temperature: 0.5 }
      );

      const parsed = llmHelpers.parseJsonResponse<{
        suggestedShareBps: number;
        reasoning: string;
      }>(response);

      if (parsed) {
        return parsed;
      }
    } catch (error) {
      console.error('AI remix share suggestion failed:', error);
    }

    // Default suggestion
    return {
      suggestedShareBps: 1500, // 15%
      reasoning: 'Default remix share of 15% applied based on standard industry practices.',
    };
  }
}

export const aiService = new AIService();
export default aiService;
