/**
 * Types for Google Places API (New) — Text Search & Place Details.
 * Strictly excludes photos and reviews per Google Places Terms (docs/integrations.md).
 */

export interface PlaceLocalizedText {
  text: string;
  languageCode?: string;
}

export interface PlaceLatLng {
  latitude: number;
  longitude: number;
}

export interface PlaceResult {
  id: string;
  displayName?: PlaceLocalizedText;
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  primaryType?: string;
  types?: string[];
  location?: PlaceLatLng;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
}

export interface TextSearchParams {
  textQuery: string;
  maxResultCount?: number;
  languageCode?: string;
  regionCode?: string;
  locationBias?: {
    circle: {
      center: PlaceLatLng;
      radius: number;
    };
  };
  pageToken?: string;
}

export interface TextSearchResponse {
  places: PlaceResult[];
  nextPageToken?: string;
}
