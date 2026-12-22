import { useCallback, useState } from 'react';

export interface GeolocationCoordinatesResult {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

export interface UseGeolocationResult {
  location: GeolocationCoordinatesResult | null;
  loading: boolean;
  error: string | null;
  getCurrentLocation: () => Promise<GeolocationCoordinatesResult | null>;
}

function getBrowserPosition(): Promise<GeolocationCoordinatesResult> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? null,
        });
      },
      (geoError) => {
        reject(new Error(geoError.message || 'Failed to get current location.'));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );
  });
}

export function useGeolocation(): UseGeolocationResult {
  const [location, setLocation] = useState<GeolocationCoordinatesResult | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getCurrentLocation =
    useCallback(async (): Promise<GeolocationCoordinatesResult | null> => {
      setLoading(true);
      setError(null);

      try {
        const coords = await getBrowserPosition();
        setLocation(coords);
        return coords;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to determine your current GPS location.';
        setError(message);
        return null;
      } finally {
        setLoading(false);
      }
    }, []);

  return { location, loading, error, getCurrentLocation };
}
