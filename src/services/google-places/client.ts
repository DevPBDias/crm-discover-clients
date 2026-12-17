import type {
  PlaceResult,
  TextSearchParams,
  TextSearchResponse,
} from './types';

const PLACES_API_BASE = 'https://places.googleapis.com/v1';

// Allowed fields per Google Places Terms (docs/integrations.md) — no photos or reviews
const TEXT_SEARCH_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.nationalPhoneNumber',
  'places.websiteUri',
  'places.primaryType',
  'places.location',
  'places.googleMapsUri',
  'places.rating',
  'places.userRatingCount',
  'nextPageToken',
].join(',');

const PLACE_DETAILS_FIELD_MASK = [
  'id',
  'displayName',
  'formattedAddress',
  'nationalPhoneNumber',
  'internationalPhoneNumber',
  'websiteUri',
  'primaryType',
  'types',
  'location',
  'googleMapsUri',
].join(',');

export class GooglePlacesError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'GooglePlacesError';
    this.status = status;
    this.code = code;
  }
}

function getApiKey(): string {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    throw new GooglePlacesError(
      'GOOGLE_PLACES_API_KEY não configurada nas variáveis de ambiente.',
      500,
      'MISSING_API_KEY'
    );
  }
  return apiKey;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  maxRetries = 2
): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        cache: 'no-store',
      });

      // Retry on rate limit (429) or transient server errors (5xx)
      if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
        const delayMs = 500 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }

      return response;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delayMs = 500 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
    }
  }

  throw new GooglePlacesError(
    lastError instanceof Error
      ? `Erro de rede ao consultar Google Places: ${lastError.message}`
      : 'Erro de rede ao consultar Google Places',
    503,
    'NETWORK_ERROR'
  );
}

async function parseErrorResponse(response: Response): Promise<GooglePlacesError> {
  try {
    const body = (await response.json()) as {
      error?: { message?: string; status?: string };
    };
    const msg = body.error?.message ?? `Google Places API error (${response.status})`;
    return new GooglePlacesError(msg, response.status, body.error?.status);
  } catch {
    return new GooglePlacesError(
      `Google Places API error (${response.status})`,
      response.status
    );
  }
}

/**
 * Searches places via Google Places API (New) Text Search.
 */
export async function searchPlacesByText(
  params: TextSearchParams
): Promise<TextSearchResponse> {
  const apiKey = getApiKey();
  const maxResultCount = Math.min(Math.max(params.maxResultCount ?? 20, 1), 20);

  const body: Record<string, unknown> = {
    textQuery: params.textQuery,
    maxResultCount,
    languageCode: params.languageCode ?? 'pt-BR',
    regionCode: params.regionCode ?? 'BR',
  };

  if (params.locationBias) {
    body.locationBias = params.locationBias;
  }
  if (params.pageToken) {
    body.pageToken = params.pageToken;
  }

  const response = await fetchWithRetry(`${PLACES_API_BASE}/places:searchText`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': TEXT_SEARCH_FIELD_MASK,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data = (await response.json()) as {
    places?: PlaceResult[];
    nextPageToken?: string;
  };

  return {
    places: data.places ?? [],
    nextPageToken: data.nextPageToken,
  };
}

/**
 * Fetches details for a specific Google Place ID via Places API (New).
 */
export async function getPlaceDetails(placeId: string): Promise<PlaceResult> {
  const apiKey = getApiKey();
  const cleanId = placeId.replace(/^places\//, '');

  const response = await fetchWithRetry(
    `${PLACES_API_BASE}/places/${encodeURIComponent(cleanId)}?languageCode=pt-BR`,
    {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACE_DETAILS_FIELD_MASK,
      },
    }
  );

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return (await response.json()) as PlaceResult;
}
