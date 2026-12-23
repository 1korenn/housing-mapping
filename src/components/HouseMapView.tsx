import {
  AttributionControl,
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
  type MapLayerMouseEvent,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { CATEGORY_STYLES, MAP_CONFIG } from '../config/map';
import type { HouseMapPoint } from '../types/house';
import { toGeoJsonFeatureCollection } from '../utils/houseData';
import { tintOpenFreeMapStyle } from '../utils/mapStyle';

setWorkerUrl(maplibreWorkerUrl);

const SOURCE_ID = 'houses-source';
const LAYER_CLUSTERS = 'houses-clusters';
const LAYER_CLUSTER_COUNT = 'houses-cluster-count';
const LAYER_POINTS = 'houses-unclustered-point';
const LAYER_SELECTED = 'houses-selected-ring';

interface HouseMapViewProps {
  points: HouseMapPoint[];
  selectedHouseId: string | null;
  focusTarget: { latitude: number; longitude: number; seq: number } | null;
  resetSignal: number;
  onSelectHouse: (houseId: string) => void;
}

export function HouseMapView({
  points,
  selectedHouseId,
  focusTarget,
  resetSignal,
  onSelectHouse,
}: HouseMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const isLoadedRef = useRef(false);
  const pointsRef = useRef(points);
  const onSelectRef = useRef(onSelectHouse);
  const [mapError, setMapError] = useState<string | null>(null);

  pointsRef.current = points;
  onSelectRef.current = onSelectHouse;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) {
      return;
    }

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container,
        style: MAP_CONFIG.styleUrl,
        center: MAP_CONFIG.center,
        zoom: MAP_CONFIG.defaultZoom,
        minZoom: MAP_CONFIG.minZoom,
        maxZoom: MAP_CONFIG.maxZoom,
        attributionControl: false,
      });
    } catch {
      setMapError('Unable to initialize the interactive map in this browser.');
      return;
    }

    mapRef.current = map;

    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(
      new AttributionControl({ compact: true }),
      'bottom-right',
    );

    const hoverPopup = new Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      className: 'house-hover-popup',
    });

    map.on('error', (event) => {
      const message = String(event?.error?.message ?? '');
      const isWorkerOrStyleFailure =
        message.toLowerCase().includes('worker') ||
        message.toLowerCase().includes('failed to fetch');
      if (isWorkerOrStyleFailure && !isLoadedRef.current) {
        setMapError(
          'Map tiles could not be loaded right now. Check your connection and reload.',
        );
      }
    });

    map.on('load', () => {
      isLoadedRef.current = true;
      setMapError(null);
      tintOpenFreeMapStyle(map);

      if (window.innerWidth < 640) {
        const attribEl = container.querySelector('.maplibregl-ctrl-attrib');
        attribEl?.classList.remove('maplibregl-compact-show');
      }

      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: toGeoJsonFeatureCollection(pointsRef.current),
        cluster: true,
        clusterMaxZoom: MAP_CONFIG.clusterMaxZoom,
        clusterRadius: MAP_CONFIG.clusterRadius,
      });

      map.addLayer({
        id: LAYER_CLUSTERS,
        type: 'circle',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': [
            'step',
            ['get', 'point_count'],
            '#ffb070',
            10,
            '#9c5e33',
          ],
          'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 25, 26],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#fffad8',
        },
      });

      map.addLayer({
        id: LAYER_CLUSTER_COUNT,
        type: 'symbol',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 12,
        },
        paint: {
          'text-color': [
            'step',
            ['get', 'point_count'],
            '#46362a',
            10,
            '#fffad8',
          ],
        },
      });

      map.addLayer({
        id: LAYER_SELECTED,
        type: 'circle',
        source: SOURCE_ID,
        filter: ['==', ['get', 'id'], ''],
        paint: {
          'circle-radius': 15,
          'circle-color': 'rgba(255, 208, 141, 0.45)',
          'circle-stroke-width': 3,
          'circle-stroke-color': '#46362a',
        },
      });

      map.addLayer({
        id: LAYER_POINTS,
        type: 'circle',
        source: SOURCE_ID,
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 6, 15, 8.5, 18, 11],
          'circle-color': [
            'match',
            ['get', 'category'],
            'Bungalow',
            CATEGORY_STYLES.Bungalow.fill,
            'Two-Storey',
            CATEGORY_STYLES['Two-Storey'].fill,
            'Ancestral',
            CATEGORY_STYLES.Ancestral.fill,
            'Apartment',
            CATEGORY_STYLES.Apartment.fill,
            '#ffb070',
          ],
          'circle-stroke-width': 2.25,
          'circle-stroke-color': [
            'match',
            ['get', 'category'],
            'Bungalow',
            CATEGORY_STYLES.Bungalow.stroke,
            'Two-Storey',
            CATEGORY_STYLES['Two-Storey'].stroke,
            'Ancestral',
            CATEGORY_STYLES.Ancestral.stroke,
            'Apartment',
            CATEGORY_STYLES.Apartment.stroke,
            '#46362a',
          ],
        },
      });

      map.on('mouseenter', LAYER_POINTS, (event: MapLayerMouseEvent) => {
        map.getCanvas().style.cursor = 'pointer';
        const feature = event.features?.[0];
        if (!feature || feature.geometry.type !== 'Point') {
          return;
        }
        const [lng, lat] = feature.geometry.coordinates as [number, number];
        const houseName = String(feature.properties?.name ?? 'House');
        hoverPopup.setLngLat([lng, lat]).setText(houseName).addTo(map);
      });

      map.on('mouseleave', LAYER_POINTS, () => {
        map.getCanvas().style.cursor = '';
        hoverPopup.remove();
      });

      map.on('mouseenter', LAYER_CLUSTERS, () => {
        map.getCanvas().style.cursor = 'pointer';
      });

      map.on('mouseleave', LAYER_CLUSTERS, () => {
        map.getCanvas().style.cursor = '';
      });

      map.on('click', LAYER_POINTS, (event: MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        const houseId = feature?.properties?.id;
        if (typeof houseId === 'string') {
          hoverPopup.remove();
          onSelectRef.current(houseId);
        }
      });

      map.on('click', LAYER_CLUSTERS, (event: MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        const clusterId = feature?.properties?.cluster_id;
        if (clusterId === undefined || !feature || feature.geometry.type !== 'Point') {
          return;
        }
        const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
        if (!source) {
          return;
        }
        source.getClusterExpansionZoom(Number(clusterId)).then((zoom) => {
          map.easeTo({
            center: feature.geometry.type === 'Point'
              ? (feature.geometry.coordinates as [number, number])
              : MAP_CONFIG.center,
            zoom,
            duration: 400,
          });
        }).catch(() => {
          // Ignore if cluster no longer exists after rapid filtering
        });
      });
    });

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      hoverPopup.remove();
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
    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    if (source) {
      source.setData(toGeoJsonFeatureCollection(points));
    }
  }, [points]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current || !map.getLayer(LAYER_SELECTED)) {
      return;
    }
    map.setFilter(LAYER_SELECTED, ['==', ['get', 'id'], selectedHouseId ?? '']);
  }, [selectedHouseId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) {
      return;
    }
    map.easeTo({
      center: [focusTarget.longitude, focusTarget.latitude],
      zoom: Math.max(map.getZoom(), 16.5),
      duration: 500,
    });
  }, [focusTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || resetSignal === 0) {
      return;
    }
    map.easeTo({
      center: MAP_CONFIG.center,
      zoom: MAP_CONFIG.defaultZoom,
      duration: 450,
    });
  }, [resetSignal]);

  return (
    <div className="relative flex-1 w-full h-full bg-[#f8f0cc]">
      <div
        ref={containerRef}
        data-testid="house-map-canvas"
        aria-label={`Interactive thematic map of houses in ${MAP_CONFIG.areaName}`}
        className="w-full h-full"
      />
      {mapError && (
        <div
          role="status"
          className="pointer-events-auto absolute bottom-12 left-4 right-4 sm:right-auto sm:max-w-md z-20 rounded-xl bg-cream/95 border border-brown/40 px-4 py-2.5 text-xs text-dark-brown shadow-md"
        >
          {mapError}
        </div>
      )}
    </div>
  );
}
