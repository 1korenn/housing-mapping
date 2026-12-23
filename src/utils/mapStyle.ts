import type { Map as MapLibreMap } from 'maplibre-gl';

/**
 * Tints the OpenFreeMap Positron base style so land, water, roads, buildings,
 * and labels harmonize with the warm cream / peach / brown palette.
 */
export function tintOpenFreeMapStyle(map: MapLibreMap): void {
  const style = map.getStyle();
  if (!style?.layers) {
    return;
  }

  for (const layer of style.layers) {
    const id = layer.id.toLowerCase();

    try {
      if (layer.type === 'background') {
        map.setPaintProperty(layer.id, 'background-color', '#f8f0cc');
        continue;
      }

      if (layer.type === 'fill') {
        if (id.includes('water')) {
          map.setPaintProperty(layer.id, 'fill-color', '#d9cab0');
        } else if (id.includes('park') || id.includes('wood') || id.includes('forest') || id.includes('grass') || id.includes('green')) {
          map.setPaintProperty(layer.id, 'fill-color', '#e9e1b8');
        } else if (id.includes('building')) {
          map.setPaintProperty(layer.id, 'fill-color', '#eedcb6');
          map.setPaintProperty(layer.id, 'fill-outline-color', '#d9b98b');
        } else if (id.includes('landuse') || id.includes('landcover') || id.includes('residential')) {
          map.setPaintProperty(layer.id, 'fill-color', '#f3e9c4');
        }
        continue;
      }

      if (layer.type === 'line') {
        if (id.includes('waterway')) {
          map.setPaintProperty(layer.id, 'line-color', '#d1bf9e');
        } else if (id.includes('casing')) {
          map.setPaintProperty(layer.id, 'line-color', '#d9bc92');
        } else if (id.includes('motorway') || id.includes('trunk') || id.includes('primary')) {
          map.setPaintProperty(layer.id, 'line-color', '#ffe2ad');
        } else if (id.includes('road') || id.includes('street') || id.includes('secondary') || id.includes('tertiary') || id.includes('highway')) {
          map.setPaintProperty(layer.id, 'line-color', '#fffad8');
        } else if (id.includes('boundary') || id.includes('admin')) {
          map.setPaintProperty(layer.id, 'line-color', '#b88d65');
        }
        continue;
      }

      if (layer.type === 'symbol') {
        if (id.includes('label') || id.includes('place') || id.includes('road') || id.includes('name')) {
          map.setPaintProperty(layer.id, 'text-color', '#46362a');
          map.setPaintProperty(layer.id, 'text-halo-color', '#fffad8');
          map.setPaintProperty(layer.id, 'text-halo-width', 1.25);
        }
      }
    } catch {
      // Skip layers whose style schema does not expose the targeted paint property.
    }
  }
}
