import { GoogleGenerativeAI } from "@google/generative-ai";
import { getCachedResponse, setCachedResponse } from "@/lib/cityCache";
import { GEMINI_MODEL, isTemporaryGeminiError } from "@/lib/gemini";

export interface GeminiCityData {
  cityName?: string;
  country?: string;
  region?: string;
  state?: string;
  cityDescription?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  attractions?: Array<Record<string, unknown>>;
  kitchens?: Array<Record<string, unknown>>;
  stays?: Array<Record<string, unknown>>;
}

function buildPrompt(locationQuery: string): string {
  return `Provide detailed information for the location "${locationQuery}" as a single JSON object.
The JSON object must contain the following top-level keys:
- "cityName": string
- "country": string
- "region": string (geographical region or state/province, e.g., "Marmara Region", "California", "Ile-de-France")
- "state": string (administrative state/province if different from region, e.g., "Istanbul", "New York", "Hauts-de-Seine")
- "cityDescription": string (2-3 sentences, concise general description)
- "coordinates": object with "latitude": number and "longitude": number
- "attractions": array of objects
- "kitchens": array of objects
- "stays": array of objects

For each item within "attractions", "kitchens", and "stays" arrays, each object must have:
- "name": string
- "description": string (1-2 sentences, brief description)
- "website": string (URL or "N/A" if not available)
- "googleMapsLink": string (URL or "N/A" if not available)

Provide 6-12 relevant suggestions for each category (attractions, kitchens, stays) if possible.
If information for a category or specific field is not found, use an empty array for categories or "N/A" for fields.
Ensure geographical coordinates are accurate. If the location query is ambiguous, use the most common interpretation.
If the query refers to a district, borough, neighborhood, or sub-region, resolve it to its parent city and return that parent city in "cityName".

Example JSON structure:
{
  "cityName": "Istanbul",
  "country": "Turkey",
  "region": "Marmara Region",
  "state": "Istanbul",
  "cityDescription": "Istanbul, Turkey's largest city, is a vibrant metropolis that bridges Europe and Asia, known for its rich history, stunning architecture, and diverse culture.",
  "coordinates": {
    "latitude": 41.0082,
    "longitude": 28.9784
  },
  "attractions": [
    {
      "name": "Hagia Sophia",
      "description": "Historic Byzantine cathedral turned mosque, now a museum showcasing stunning architecture.",
      "website": "https://ayasofyacamii.gov.tr/",
      "googleMapsLink": "https://maps.google.com/maps?q=Hagia+Sophia"
    }
  ],
  "kitchens": [],
  "stays": []
}`;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry(locationQuery: string, apiKey: string): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
  const retryDelaysMs = [1500, 4000];

  for (let attempt = 0; attempt <= retryDelaysMs.length; attempt += 1) {
    try {
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: buildPrompt(locationQuery) }] }],
        generationConfig: {
          responseMimeType: "application/json",
        },
      });
      return result.response.text();
    } catch (error: any) {
      const isLastAttempt = attempt === retryDelaysMs.length;
      if (!isTemporaryGeminiError(error) || isLastAttempt) {
        throw error;
      }

      console.warn(`Gemini temporarily unavailable. Retrying attempt ${attempt + 2} for "${locationQuery}"...`);
      await sleep(retryDelaysMs[attempt]);
    }
  }

  throw new Error("Gemini request failed unexpectedly");
}

function extractJsonPayload(text: string): string {
  const cleanedText = text.trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  if (cleanedText.startsWith("{") && cleanedText.endsWith("}")) {
    return cleanedText;
  }

  const firstBrace = cleanedText.indexOf("{");
  const lastBrace = cleanedText.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return cleanedText.slice(firstBrace, lastBrace + 1);
  }

  throw new Error(`Gemini returned non-JSON content: ${cleanedText.slice(0, 160)}`);
}

export async function fetchGeminiCityData(locationQuery: string): Promise<GeminiCityData> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Gemini API key not configured");
  }

  const endpoint = "gemini";
  const cacheParams = { locationQuery };

  try {
    const cachedResponse = await getCachedResponse(endpoint, cacheParams);
    if (cachedResponse) {
      return cachedResponse as GeminiCityData;
    }
  } catch (cacheError) {
    console.warn("Cache lookup failed for Gemini, proceeding with API call:", cacheError);
  }

  const text = await generateWithRetry(locationQuery, apiKey);

  const data = JSON.parse(extractJsonPayload(text)) as GeminiCityData;

  try {
    await setCachedResponse(endpoint, cacheParams, data);
  } catch (cacheError) {
    console.warn("Failed to cache Gemini response:", cacheError);
  }

  return data;
}
