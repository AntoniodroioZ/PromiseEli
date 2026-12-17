import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';

/**
 * Genera una curva cuadrática suave entre dos coordenadas [lng, lat]
 * para que el "caminito de logros" tenga una trayectoria orgánica y luminosa.
 */
function buildCurvedSegment(from, to, steps = 28, curveFactor = 0.14) {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const mx = (x0 + x1) / 2 - dy * curveFactor;
  const my = (y0 + y1) / 2 + dx * curveFactor;

  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const x = inv * inv * x0 + 2 * inv * t * mx + t * t * x1;
    const y = inv * inv * y0 + 2 * inv * t * my + t * t * y1;
    points.push([x, y]);
  }
  return points;
}

function buildRouteCoordinates(stops, upToIndex, partialProgress = 1) {
  if (!stops.length || upToIndex < 0) return [];
  const clamped = Math.min(upToIndex, stops.length - 1);
  if (clamped === 0) {
    const p = stops[0].coordinates;
    return [p, [p[0] + 0.0001, p[1] + 0.0001]];
  }

  const allCoords = [];
  for (let i = 0; i < clamped; i++) {
    const seg = buildCurvedSegment(
      stops[i].coordinates,
      stops[i + 1].coordinates,
      26,
      i % 2 === 0 ? 0.14 : -0.14
    );
    if (i < clamped - 1) {
      allCoords.push(...(i === 0 ? seg : seg.slice(1)));
    } else {
      const count = Math.max(2, Math.round(seg.length * Math.max(0.04, partialProgress)));
      const sliced = seg.slice(0, count);
      allCoords.push(...(i === 0 ? sliced : sliced.slice(1)));
    }
  }
  return allCoords;
}

const FALLBACK_DARK_STYLE = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#050814' },
    },
  ],
};

export default function MapGlobeStage({
  stops,
  mapConfig,
  activeStopIndex,
  zoomOutProgress,
  opacity,
  isVisible,
  onMapReady,
  onSelectStop,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const styleLoadedRef = useRef(false);
  const prevStopIndexRef = useRef(-1);
  const routeAnimRef = useRef(null);
  const wasZoomingOutRef = useRef(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [styleReady, setStyleReady] = useState(false);

  // Inicialización de MapLibre GL JS (projection: 'globe')
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    let readyNotified = false;
    const notifyReady = () => {
      if (!readyNotified) {
        readyNotified = true;
        onMapReady?.();
      }
    };

    // Timeout de seguridad para no bloquear jamás la pantalla de bienvenida
    const safetyTimer = setTimeout(notifyReady, 3800);

    let map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: mapConfig?.styleUrl || FALLBACK_DARK_STYLE,
        center: stops[0]?.coordinates || mapConfig?.initialCenter || [-99.1332, 19.34],
        zoom: stops[0]?.zoom ? stops[0].zoom - 1.5 : 10.5,
        pitch: 42,
        bearing: -10,
        interactive: false,
        attributionControl: false,
        antialias: true,
        renderWorldCopies: false,
      });

      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right');
    } catch {
      setMapFailed(true);
      notifyReady();
      clearTimeout(safetyTimer);
      return undefined;
    }

    mapRef.current = map;

    const setupGlobeAndLayers = () => {
      if (styleLoadedRef.current) return;
      styleLoadedRef.current = true;

      try {
        map.setProjection({ type: 'globe' });
      } catch {
        // Fallback silencioso si la versión no soporta globe
      }

      try {
        map.setSky?.({
          'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 5, 0.65, 8, 0],
          'sky-color': '#05070e',
          'horizon-color': '#182b5c',
          'fog-color': '#0a1228',
        });
      } catch {
        // Opcional en estilos vectoriales
      }

      // Fuente GeoJSON para el caminito luminoso de logros
      if (!map.getSource('achievement-route')) {
        map.addSource('achievement-route', {
          type: 'geojson',
          lineMetrics: true,
          data: {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: buildRouteCoordinates(stops, 0, 1),
            },
          },
        });
      }

      if (!map.getLayer('route-outer-glow')) {
        map.addLayer({
          id: 'route-outer-glow',
          type: 'line',
          source: 'achievement-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-width': 13,
            'line-blur': 10,
            'line-opacity': 0.45,
            'line-gradient': [
              'interpolate',
              ['linear'],
              ['line-progress'],
              0,
              '#5eead4',
              0.5,
              '#818cf8',
              1,
              '#f5d796',
            ],
          },
        });
      }

      if (!map.getLayer('route-core')) {
        map.addLayer({
          id: 'route-core',
          type: 'line',
          source: 'achievement-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-width': 3.2,
            'line-opacity': 0.95,
            'line-gradient': [
              'interpolate',
              ['linear'],
              ['line-progress'],
              0,
              '#99f6e4',
              0.45,
              '#93c5fd',
              0.8,
              '#ddd6fe',
              1,
              '#fef3c7',
            ],
          },
        });
      }

      // Marcadores luminosos en cada parada
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = stops.map((stop, idx) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.setAttribute('aria-label', stop.location);
        el.className = 'relative w-8 h-8 cursor-pointer focus:outline-none pointer-events-auto';
        el.innerHTML = `
          <span class="marker-pulse absolute left-1/2 top-1/2 w-5 h-5 rounded-full opacity-0" style="background: radial-gradient(circle, ${stop.accent || '#f5d796'}aa 0%, transparent 72%);"></span>
          <span class="marker-dot absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-500"></span>
        `;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelectStop?.(idx);
        });

        return new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat(stop.coordinates)
          .addTo(map);
      });

      setStyleReady(true);
      notifyReady();
    };

    map.on('style.load', setupGlobeAndLayers);
    map.on('load', setupGlobeAndLayers);

    map.on('error', (err) => {
      // Si falla la descarga de tiles remotos, activamos estilo oscuro de respaldo
      if (!styleLoadedRef.current && err?.error) {
        try {
          map.setStyle(FALLBACK_DARK_STYLE);
        } catch {
          setMapFailed(true);
        }
        notifyReady();
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      if (routeAnimRef.current) cancelAnimationFrame(routeAnimRef.current);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      styleLoadedRef.current = false;
    };
  }, [stops, mapConfig]);

  // Actualizar marcadores, flyTo y trazo animado al cambiar de parada
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) return;
    if (zoomOutProgress > 0.02) return;

    const currentStop = stops[activeStopIndex];
    if (!currentStop) return;

    // Actualizar apariencia visual de cada marcador
    markersRef.current.forEach((marker, idx) => {
      const el = marker.getElement();
      const pulse = el.querySelector('.marker-pulse');
      const dot = el.querySelector('.marker-dot');
      const accent = stops[idx]?.accent || '#f5d796';

      if (idx === activeStopIndex) {
        dot.style.width = '14px';
        dot.style.height = '14px';
        dot.style.background = '#fff9eb';
        dot.style.boxShadow = `0 0 18px 4px ${accent}, 0 0 6px 2px #ffffff`;
        dot.style.border = '2px solid #f5d796';
        pulse.style.opacity = '1';
        pulse.style.animation = 'beaconPulse 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite';
      } else if (idx < activeStopIndex) {
        dot.style.width = '9px';
        dot.style.height = '9px';
        dot.style.background = '#f5d796';
        dot.style.boxShadow = `0 0 10px 2px ${accent}99`;
        dot.style.border = '1.5px solid rgba(255,255,255,0.7)';
        pulse.style.opacity = '0';
        pulse.style.animation = 'none';
      } else {
        dot.style.width = '6px';
        dot.style.height = '6px';
        dot.style.background = 'rgba(196, 214, 255, 0.35)';
        dot.style.boxShadow = '0 0 6px rgba(147, 197, 253, 0.35)';
        dot.style.border = '1px solid rgba(255,255,255,0.25)';
        pulse.style.opacity = '0';
        pulse.style.animation = 'none';
      }
    });

    // Padding inferior en móvil para que el punto luminoso quede arriba de la tarjeta glassmorphism
    const isPortraitMobile = window.innerHeight > window.innerWidth;
    const bottomPadding = isPortraitMobile ? Math.round(window.innerHeight * 0.38) : 110;

    map.flyTo({
      center: currentStop.coordinates,
      zoom: currentStop.zoom ?? 14,
      pitch: currentStop.pitch ?? 50,
      bearing: currentStop.bearing ?? 0,
      padding: { top: 64, bottom: bottomPadding, left: 20, right: 20 },
      duration: prevStopIndexRef.current === -1 ? 1400 : 1650,
      essential: true,
      curve: 1.35,
    });

    // Animar el trazo luminoso del caminito
    if (routeAnimRef.current) cancelAnimationFrame(routeAnimRef.current);

    const isAdvancing = activeStopIndex > prevStopIndexRef.current;
    prevStopIndexRef.current = activeStopIndex;

    const source = map.getSource('achievement-route');
    if (!source) return;

    if (!isAdvancing || activeStopIndex === 0) {
      source.setData({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: buildRouteCoordinates(stops, activeStopIndex, 1),
        },
      });
      return;
    }

    const startTime = performance.now();
    const duration = 1150;
    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      source.setData({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: buildRouteCoordinates(stops, activeStopIndex, eased),
        },
      });
      if (t < 1) {
        routeAnimRef.current = requestAnimationFrame(tick);
      }
    };
    routeAnimRef.current = requestAnimationFrame(tick);
  }, [activeStopIndex, stops, styleReady, zoomOutProgress > 0.02]);

  // Zoom-out continuo hacia modo globo durante la transición Acto 1 -> Acto 2
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;

    const lastStop = stops[stops.length - 1];
    if (!lastStop) return;

    if (zoomOutProgress > 0.002) {
      if (!wasZoomingOutRef.current) {
        // Detener cualquier flyTo activo para que el zoom-out responda al instante al scroll
        map.stop();
      }
      wasZoomingOutRef.current = true;
      const p = Math.min(1, Math.max(0, zoomOutProgress));
      // Curva suave para alejar la cámara de la ciudad al planeta Tierra
      const eased = 1 - Math.pow(1 - p, 2.1);
      const startZoom = lastStop.zoom ?? 12.2;
      const targetZoom = 1.4;
      const currentZoom = startZoom + (targetZoom - startZoom) * eased;
      const currentPitch = (lastStop.pitch ?? 46) * (1 - Math.min(1, p * 1.4));
      const currentBearing = (lastStop.bearing ?? 6) * (1 - p);

      const isPortraitMobile = window.innerHeight > window.innerWidth;
      const startBottomPad = isPortraitMobile ? Math.round(window.innerHeight * 0.38) : 110;
      const currentPad = startBottomPad * (1 - Math.min(1, p * 1.6));

      map.jumpTo({
        center: [
          lastStop.coordinates[0] + (-99.0 - lastStop.coordinates[0]) * eased,
          lastStop.coordinates[1] + (21.0 - lastStop.coordinates[1]) * eased,
        ],
        zoom: currentZoom,
        pitch: currentPitch,
        bearing: currentBearing,
        padding: { top: 40 * (1 - p), bottom: currentPad, left: 0, right: 0 },
      });

      try {
        const lineOpacity = Math.max(0, 1 - p * 1.5);
        map.setPaintProperty('route-core', 'line-opacity', lineOpacity * 0.95);
        map.setPaintProperty('route-outer-glow', 'line-opacity', lineOpacity * 0.45);
      } catch {
        // ignore
      }
    } else if (wasZoomingOutRef.current) {
      wasZoomingOutRef.current = false;
      try {
        map.setPaintProperty('route-core', 'line-opacity', 0.95);
        map.setPaintProperty('route-outer-glow', 'line-opacity', 0.45);
      } catch {
        // ignore
      }
      // Re-enfocar última parada si el usuario scrollea hacia arriba
      const targetStop = stops[activeStopIndex] || lastStop;
      const isPortraitMobile = window.innerHeight > window.innerWidth;
      map.flyTo({
        center: targetStop.coordinates,
        zoom: targetStop.zoom ?? 13.8,
        pitch: targetStop.pitch ?? 55,
        bearing: targetStop.bearing ?? 8,
        padding: {
          top: 64,
          bottom: isPortraitMobile ? Math.round(window.innerHeight * 0.38) : 110,
          left: 20,
          right: 20,
        },
        duration: 900,
      });
    }
  }, [zoomOutProgress, stops, activeStopIndex]);

  // Ajustar canvas cuando cambia el viewport o cuando el mapa pasa a ser visible
  useEffect(() => {
    const handleResize = () => {
      mapRef.current?.resize();
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (isVisible && mapRef.current) {
      mapRef.current.resize();
    }
  }, [isVisible]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-200"
      style={{
        opacity,
        visibility: isVisible ? 'visible' : 'hidden',
      }}
      aria-hidden={!isVisible}
    >
      {/* Contenedor MapLibre */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Fallback visual estelar si WebGL/tiles del mapa fallaran */}
      {mapFailed && (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,#14234a_0%,#070c1b_55%,#05070e_100%)]" />
      )}

      {/* Viñeta cósmica atmosférica para fundir bordes con el espacio */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(5,7,14,0) 35%, rgba(5,7,14,0.58) 78%, rgba(5,7,14,0.92) 100%)',
        }}
      />

      {/* Degradado inferior para legibilidad perfecta de la tarjeta */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%]"
        style={{
          background:
            'linear-gradient(to top, rgba(5,7,14,0.94) 0%, rgba(5,7,14,0.55) 55%, rgba(5,7,14,0) 100%)',
        }}
      />
    </div>
  );
}
