import { NextRequest, NextResponse } from "next/server";
import { getGeminiErrorMessage } from '@/lib/gemini';
import { fetchGeminiCityData } from "@/lib/services/geminiCityData";

export async function POST(request: NextRequest) {
  try {
    const { locationQuery } = await request.json();

    if (!locationQuery) {
      return NextResponse.json(
        { error: "Missing locationQuery in request body" },
        { status: 400 }
      );
    }

    // Check if Gemini API key exists
    if (!process.env.GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY is not set');
      return NextResponse.json(
        { error: "Gemini API key not configured" },
        { status: 500 }
      );
    }

    console.log('Processing Gemini request for:', locationQuery);
    const data = await fetchGeminiCityData(locationQuery);
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Unexpected error in Gemini API:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      status: error.status
    });
    
    const message = error?.message?.includes("Gemini")
      ? getGeminiErrorMessage(error)
      : `Internal server error: ${error.message}`;

    return NextResponse.json({ error: message }, { status: error.status || 500 });
  }
}
