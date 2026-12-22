import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { useLanguage } from '../../contexts/LanguageContext';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useAppSettings } from '../../contexts/AppSettingsContext';

export const DEFAULT_MAP_CENTER: readonly [number, number] = [27.7006, 83.4484];

export interface PickedLocation {
  latitude: number;
  longitude: number;
  address: string;
  wardNumber: number | null;
}

export interface LocationPickerModalProps {
  isOpen: boolean;
  initialLatitude?: number | null;
  initialLongitude?: number | null;
  initialAddress?: string | null;
  initialWardNumber?: number | null;
  onConfirm: (location: PickedLocation) => void;
  onClose: () => void;
}

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'hamro-palika-map-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#005087;color:#ffffff;border:3px solid #ffffff;box-shadow:0 4px 10px rgba(0,0,0,0.28);transform:translate(-50%,-50%);">
      <span class="material-symbols-outlined icon-filled" style="font-size:18px;">location_on</span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [0, 0],
  });
}

export function LocationPickerModal({
  isOpen,
  initialLatitude,
  initialLongitude,
  initialAddress,
  initialWardNumber,
  onConfirm,
  onClose,
}: LocationPickerModalProps): React.ReactElement | null {
  const { language, t } = useLanguage();
  const { wardOptions } = useAppSettings();
  const { getCurrentLocation, loading: gpsLoading, error: gpsError } =
    useGeolocation();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [lat, setLat] = useState<number>(
    initialLatitude ?? DEFAULT_MAP_CENTER[0]
  );
  const [lng, setLng] = useState<number>(
    initialLongitude ?? DEFAULT_MAP_CENTER[1]
  );
  const [address, setAddress] = useState<string>(initialAddress ?? '');
  const [wardNumber, setWardNumber] = useState<number | null>(
    initialWardNumber ?? null
  );

  // Sync state when modal opens with new initial props
  useEffect(() => {
    if (!isOpen) return;
    setLat(initialLatitude ?? DEFAULT_MAP_CENTER[0]);
    setLng(initialLongitude ?? DEFAULT_MAP_CENTER[1]);
    setAddress(initialAddress ?? '');
    setWardNumber(initialWardNumber ?? null);
  }, [isOpen, initialLatitude, initialLongitude, initialAddress, initialWardNumber]);

  // Initialize Leaflet map
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    const startLat = initialLatitude ?? DEFAULT_MAP_CENTER[0];
    const startLng = initialLongitude ?? DEFAULT_MAP_CENTER[1];

    const map = L.map(mapContainerRef.current, {
      center: [startLat, startLng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([startLat, startLng], {
      icon: createPinIcon(),
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      setLat(Number(pos.lat.toFixed(6)));
      setLng(Number(pos.lng.toFixed(6)));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([nextLat, nextLng]);
      setLat(nextLat);
      setLng(nextLng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure tiles render properly after modal animation
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [isOpen, initialLatitude, initialLongitude]);

  const handleUseCurrentGps = async () => {
    const coords = await getCurrentLocation();
    if (!coords) return;

    const nextLat = Number(coords.latitude.toFixed(6));
    const nextLng = Number(coords.longitude.toFixed(6));
    setLat(nextLat);
    setLng(nextLng);

    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([nextLat, nextLng]);
      mapRef.current.setView([nextLat, nextLng], 16, { animate: true });
    }
  };

  if (!isOpen) return null;

  const titleText =
    language === 'ne' ? 'स्थान छान्नुहोस्' : 'Pick Location';
  const gpsBtnText =
    language === 'ne' ? 'मेरो हालको GPS स्थान प्रयोग गर्नुहोस्' : 'Use Current GPS Location';
  const wardLabel = language === 'ne' ? 'वडा नम्बर' : 'Ward Number';
  const addressLabel =
    language === 'ne' ? 'टोल / ठेगाना विवरण' : 'Area / Street Address';
  const addressPlaceholder =
    language === 'ne'
      ? 'जस्तै: मुख्य चोक, वडा नं. १'
      : 'e.g., Main Chowk, Ward No. 1';
  const hintText =
    language === 'ne'
      ? 'नक्सामा ट्याप गरी पिन सार्नुहोस्।'
      : 'Tap anywhere on the map or drag the pin to adjust.';

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-on-surface/50 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={titleText}
    >
      <div className="bg-surface-container-lowest w-full max-w-2xl rounded-2xl overflow-hidden ambient-float flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant/40 bg-surface-container-low">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined icon-filled text-primary text-[22px]">
              pin_drop
            </span>
            <h2 className="text-base font-bold text-on-surface">{titleText}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Map */}
        <div className="relative w-full h-64 sm:h-80 bg-surface-container">
          <div ref={mapContainerRef} className="w-full h-full z-0" />
          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={gpsLoading}
            className="absolute bottom-3 right-3 z-[400] inline-flex items-center gap-1.5 rounded-full bg-primary text-on-primary px-3.5 py-2 text-xs font-semibold ambient-button-shadow hover:bg-primary-container disabled:opacity-60 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">
              {gpsLoading ? 'sync' : 'my_location'}
            </span>
            <span>{gpsLoading ? t.common.loading : gpsBtnText}</span>
          </button>
        </div>

        {/* Details Form */}
        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>{hintText}</span>
            <span className="font-mono bg-surface-container-low px-2 py-0.5 rounded text-on-surface">
              {lat.toFixed(5)}, {lng.toFixed(5)}
            </span>
          </div>

          {gpsError && (
            <p className="text-xs text-error bg-error-container/60 px-3 py-2 rounded-lg">
              {gpsError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {wardLabel}
              </label>
              <select
                value={wardNumber ?? ''}
                onChange={(e) =>
                  setWardNumber(e.target.value ? Number(e.target.value) : null)
                }
                className="w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="">
                  {language === 'ne' ? 'वडा छान्नुहोस्' : 'Select Ward'}
                </option>
                {wardOptions.map((w) => (
                  <option key={w.wardNumber} value={w.wardNumber}>
                    {language === 'ne' ? w.labelNe : w.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {addressLabel}
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={addressPlaceholder}
                className="w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-outline-variant/40 bg-surface-container-low">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-on-surface-variant hover:bg-surface-container transition-colors"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={() =>
              onConfirm({
                latitude: lat,
                longitude: lng,
                address: address.trim(),
                wardNumber,
              })
            }
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-primary text-on-primary hover:bg-primary-container ambient-button-shadow transition-colors"
          >
            {language === 'ne' ? 'स्थान पुष्टि गर्नुहोस्' : 'Confirm Location'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default LocationPickerModal;
