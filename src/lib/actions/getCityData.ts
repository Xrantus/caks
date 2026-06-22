'use server'

import type { PointOfInterest } from '../hooks/useCityData';
import { getGeminiErrorMessage } from '../gemini';
import { fetchGeminiCityData } from '../services/geminiCityData';

export interface CityDataResponse {
  loading: boolean;
  error: string | null;
  cityName?: string;
  country?: string;
  region?: string;
  state?: string;
  cityDescription?: string;
  attractions: PointOfInterest[];
  kitchens: PointOfInterest[];
  stays: PointOfInterest[];
}

function normalizePointsOfInterest(items: unknown): PointOfInterest[] {
  if (!Array.isArray(items)) {
    return [];
  }

  return items.map((item, index) => {
    const value = item as Partial<PointOfInterest> & Record<string, unknown>;
    return {
      id: String(value.id ?? value.name ?? `poi-${index}`),
      name: String(value.name ?? "Unknown"),
      description: typeof value.description === 'string' ? value.description : undefined,
      website: typeof value.website === 'string' ? value.website : undefined,
      googleMapsLink: typeof value.googleMapsLink === 'string' ? value.googleMapsLink : undefined,
      geoCode: value.geoCode as PointOfInterest['geoCode'] | undefined,
    };
  });
}

export async function getCityData(locationName: string): Promise<CityDataResponse> {
  try {
    console.log('getCityData called with:', locationName);
    const data = await fetchGeminiCityData(locationName);

    return {
      loading: false,
      error: null,
      cityName: data.cityName,
      country: data.country,
      region: data.region,
      state: data.state,
      cityDescription: data.cityDescription,
      attractions: normalizePointsOfInterest(data.attractions),
      kitchens: normalizePointsOfInterest(data.kitchens),
      stays: normalizePointsOfInterest(data.stays),
    };
  } catch (error: any) {
    console.error('Error fetching city data:', error);
    return {
      loading: false,
      error: getGeminiErrorMessage(error) || error.message || 'Failed to fetch POI data',
      attractions: [],
      kitchens: [],
      stays: [],
    };
  }
} 
