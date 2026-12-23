import {
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
  type MapMouseEvent,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef } from 'react';
import { MAP_CONFIG } from '../../config/map';
import type { HouseMapPoint } from '../../types/house';
import { isValidCoordinate, toGeoJsonFeatureCollection } from '../../utils/houseData';
import { tintOpenFreeMapStyle } from '../../utils/mapStyle';

setWorkerUrl(maplibreWorkerUrl);

const EXISTING_SOURCE = 'picker-existing-source';
const PICKED_SOURCE = 'picker-pin-source';

interface LocationPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  existingHouses: HouseMapPoint[];
  editingHouseId: string | null;
  onPickLocation: (latitude: number, longitude: number) => void;
}

function buildPinCollection(latitude: number | null, longitude: number | null) {
  if (
    latitude === null ||
    longitude === null ||
    !isValidCoordinate(latitude, longitude)
  ) {
    return {
      type: 'FeatureCollection' as const,
      features: [],
    };
  }
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [longitude, latitude] as [number, number],
        },
        properties: {},
      },
    ],
  };
}

export function LocationPickerMap({
  latitude,
  longitude,
  existingHouses,
  editingHouseId,
  onPickLocation,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const isLoadedRef = useRef(false);
  const onPickRef = useRef(onPickLocation);
  const coordsRef = useRef({ latitude, longitude });
  const existingRef = useRef(existingHouses);
  const editingIdRef = useRef(editingHouseId);

  onPickRef.current = onPickLocation;
  coordsRef.current = { latitude, longitude };
  existingRef.current = existingHouses;
  editingIdRef.current = editingHouseId;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) {
      return;
    }

    const hasInitialPin =
      coordsRef.current.latitude !== null &&
      coordsRef.current.longitude !== null &&
      isValidCoordinate(coordsRef.current.latitude, coordsRef.current.longitude);

    const map = new MapLibreMap({
      container,
      style: MAP_CONFIG.styleUrl,
      center: hasInitialPin
        ? [coordsRef.current.longitude!, coordsRef.current.latitude!]
        : MAP_CONFIG.center,
      zoom: hasInitialPin ? 16.5 : MAP_CONFIG.defaultZoom,
      minZoom: MAP_CONFIG.minZoom,
      maxZoom: MAP_CONFIG.maxZoom,
      attributionControl: false,
    });

    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    map.getCanvas().style.cursor = 'crosshair';

    map.on('load', () => {
      isLoadedRef.current = true;
      tintOpenFreeMapStyle(map);

      const contextPoints = existingRef.current.filter(
        (h) => h.id !== editingIdRef.current,
      );

      map.addSource(EXISTING_SOURCE, {
        type: 'geojson',
        data: toGeoJsonFeatureCollection(contextPoints),
      });

      map.addLayer({
        id: 'picker-existing-dots',
        type: 'circle',
        source: EXISTING_SOURCE,
        paint: {
          'circle-radius': 5,
          'circle-color': '#9c5e33',
          'circle-opacity': 0.35,
          'circle-stroke-width': 1,
          'circle-stroke-color': '#46362a',
          'circle-stroke-opacity': 0.4,
        },
      });

      map.addSource(PICKED_SOURCE, {
        type: 'geojson',
        data: buildPinCollection(
          coordsRef.current.latitude,
          coordsRef.current.longitude,
        ),
      });

      map.addLayer({
        id: 'picker-pin-halo',
        type: 'circle',
        source: PICKED_SOURCE,
        paint: {
          'circle-radius': 17,
          'circle-color': '#ffb070',
          'circle-opacity': 0.38,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#9c5e33',
        },
      });

      map.addLayer({
        id: 'picker-pin-core',
        type: 'circle',
        source: PICKED_SOURCE,
        paint: {
          'circle-radius': 7,
          'circle-color': '#46362a',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#fffad8',
        },
      });

      map.on('click', (event: MapMouseEvent) => {
        const pickedLat = Number(event.lngLat.lat.toFixed(6));
        const pickedLng = Number(event.lngLat.lng.toFixed(6));
        onPickRef.current(pickedLat, pickedLng);
      });
    });

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      isLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) {
      return;
    }
    const source = map.getSource(PICKED_SOURCE) as GeoJSONSource | undefined;
    if (source) {
      source.setData(buildPinCollection(latitude, longitude));
    }
    if (
      latitude !== null &&
      longitude !== null &&
      isValidCoordinate(latitude, longitude)
    ) {
      map.easeTo({
        center: [longitude, latitude],
        duration: 280,
      });
    }
  }, [latitude, longitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) {
      return;
    }
    const source = map.getSource(EXISTING_SOURCE) as GeoJSONSource | undefined;
    if (source) {
      const contextPoints = existingHouses.filter((h) => h.id !== editingHouseId);
      source.setData(toGeoJsonFeatureCollection(contextPoints));
    }
  }, [existingHouses, editingHouseId]);

  return (
    <div className="relative w-full h-64 sm:h-full min-h-[260px] rounded-2xl overflow-hidden border border-brown/35 bg-[#f8f0cc]">
      <div
        ref={containerRef}
        data-testid="location-picker-map"
        aria-label="Click map to choose house coordinates"
        className="w-full h-full"
      />
      <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-cream/95 border border-brown/30 px-2.5 py-1 text-xs font-medium text-dark-brown shadow-sm">
        Click map to place pin
      </div>
    </div>
  );
}
