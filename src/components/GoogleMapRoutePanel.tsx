import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Clock,
  LocateFixed,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Coordinates, MapRouteResult, MapStop } from '../types';

interface GoogleMapRoutePanelProps {
  initialOrigin?: string;
  initialDestination?: string;
  initialMode?: 'DRIVE' | 'TRANSIT' | 'WALK';
  initialWaypoints?: string[];
  presetRoute?: MapRouteResult | null;
  title?: string;
  subtitle?: string;
  compactControls?: boolean;
}

interface PlaceSuggestion {
  place_id: string;
  description: string;
  city?: string;
}

function LiveRoutesPolyline({
  originCoords,
  destinationCoords,
  travelMode,
}: {
  originCoords: Coordinates;
  destinationCoords: Coordinates;
  travelMode: 'DRIVE' | 'TRANSIT' | 'WALK';
}) {
  const map = useMap();
  const routesLibrary = useMapsLibrary('routes');
  const polylineRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || !routesLibrary) return;
    let cancelled = false;

    async function drawRoute() {
      try {
        const RouteClass = (
          routesLibrary as unknown as {
            Route?: {
              computeRoutes: (req: unknown) => Promise<{
                routes?: Array<{
                  path?: Array<{ lat: number; lng: number }>;
                  createPolylines?: () => google.maps.Polyline[];
                }>;
              }>;
            };
          }
        ).Route;

        if (!RouteClass?.computeRoutes) return;

        const { routes } = await RouteClass.computeRoutes({
          origin: originCoords,
          destination: destinationCoords,
          travelMode,
          fields: ['path', 'distanceMeters', 'durationMillis'],
        });

        if (cancelled) return;
        if (polylineRef.current) {
          polylineRef.current.setMap(null);
          polylineRef.current = null;
        }

        const first = routes?.[0];
        if (first?.createPolylines) {
          const lines = first.createPolylines();
          if (lines[0]) {
            lines[0].setMap(map);
            polylineRef.current = lines[0];
          }
        } else if (first?.path && window.google?.maps?.Polyline) {
          const line = new window.google.maps.Polyline({
            path: first.path,
            strokeColor: '#1D4ED8',
            strokeWeight: 5,
            strokeOpacity: 0.85,
            map,
          });
          polylineRef.current = line;
        }
      } catch {
        // Fallback line if Routes JS API restricts mode
        if (!cancelled && window.google?.maps?.Polyline) {
          polylineRef.current = new window.google.maps.Polyline({
            path: [originCoords, destinationCoords],
            strokeColor: '#2563EB',
            strokeWeight: 4,
            strokeOpacity: 0.75,
            map,
          });
        }
      }
    }

    drawRoute();
    return () => {
      cancelled = true;
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [
    map,
    routesLibrary,
    originCoords.lat,
    originCoords.lng,
    destinationCoords.lat,
    destinationCoords.lng,
    travelMode,
  ]);

  return null;
}

function MapBoundsFitter({ waypoints }: { waypoints: MapStop[] }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !window.google?.maps?.LatLngBounds || waypoints.length === 0) {
      return;
    }
    const bounds = new window.google.maps.LatLngBounds();
    waypoints.forEach((w) => bounds.extend({ lat: w.lat, lng: w.lng }));
    map.fitBounds(bounds, 64);
  }, [map, waypoints]);

  return null;
}

function InteractiveCorridorCanvas({
  route,
  userLocation,
  selectedStop,
  onSelectStop,
}: {
  route: MapRouteResult;
  userLocation: Coordinates | null;
  selectedStop: MapStop | null;
  onSelectStop: (stop: MapStop | null) => void;
}) {
  const allPoints: Coordinates[] = [
    ...route.waypoints.map((w) => ({ lat: w.lat, lng: w.lng })),
    ...(userLocation ? [userLocation] : []),
  ];

  const lats = allPoints.map((p) => p.lat);
  const lngs = allPoints.map((p) => p.lng);
  const minLat = Math.min(...lats) - 1.2;
  const maxLat = Math.max(...lats) + 1.2;
  const minLng = Math.min(...lngs) - 1.5;
  const maxLng = Math.max(...lngs) + 1.5;

  const project = (c: Coordinates) => {
    const x =
      ((c.lng - minLng) / Math.max(0.01, maxLng - minLng)) * 720 + 40;
    const y =
      ((maxLat - c.lat) / Math.max(0.01, maxLat - minLat)) * 320 + 45;
    return { x, y };
  };

  const pathD = route.waypoints
    .map((w, idx) => {
      const pt = project(w);
      return `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-sky-50 via-blue-50/40 to-emerald-50/30">
      <svg
        viewBox="0 0 800 410"
        className="h-full w-full"
        role="img"
        aria-label={`Interactive route map from ${route.origin} to ${route.destination}`}
      >
        <defs>
          <pattern
            id="mapGrid"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="0.6"
              strokeOpacity="0.45"
            />
          </pattern>
        </defs>
        <rect width="800" height="410" fill="url(#mapGrid)" />

        {/* Subtle topographic corridor glow */}
        <path
          d={pathD}
          fill="none"
          stroke="#93C5FD"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.45"
        />
        {/* Active route polyline */}
        <path
          d={pathD}
          fill="none"
          stroke="#1D4ED8"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Origin, Intermediate Stops, Destination Markers */}
        {route.waypoints.map((stop, idx) => {
          const pt = project(stop);
          const color =
            stop.type === 'origin'
              ? '#059669'
              : stop.type === 'destination'
              ? '#DC2626'
              : '#1D4ED8';
          const labelOffsetY = idx % 2 === 0 ? -16 : 24;
          return (
            <g
              key={`${stop.name}-${idx}`}
              className="cursor-pointer"
              onClick={() => onSelectStop(stop)}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={stop.type === 'intermediate' ? 7 : 10}
                fill={color}
                stroke="#FFFFFF"
                strokeWidth="3"
              />
              <rect
                x={pt.x - 54}
                y={pt.y + labelOffsetY - 12}
                width="108"
                height="20"
                rx="6"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1"
              />
              <text
                x={pt.x}
                y={pt.y + labelOffsetY + 2}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="#0F172A"
              >
                {stop.name.slice(0, 16)}
              </text>
            </g>
          );
        })}

        {/* Traveller Live Geolocation Marker */}
        {userLocation && (() => {
          const pt = project(userLocation);
          return (
            <g>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="14"
                fill="#0284C7"
                fillOpacity="0.22"
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r="6"
                fill="#0284C7"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
            </g>
          );
        })()}
      </svg>

      {/* Top Overlay Badge */}
      <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs shadow-xs">
        <span className="font-semibold text-slate-800">
          Route Corridor Preview
        </span>{' '}
        <span className="text-slate-500">
          · {route.distance_km} km · {route.duration_text}
        </span>
      </div>

      {/* Selected Stop Detail Popup */}
      {selectedStop && (
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 text-xs shadow-md sm:right-auto sm:min-w-[280px]">
          <div>
            <div className="font-bold text-slate-900">{selectedStop.name}</div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500">
              {selectedStop.type.toUpperCase()} · {selectedStop.lat.toFixed(4)},{' '}
              {selectedStop.lng.toFixed(4)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectStop(null)}
            className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

export function GoogleMapRoutePanel({
  initialOrigin = 'Bengaluru',
  initialDestination = 'Hyderabad',
  initialMode = 'DRIVE',
  initialWaypoints = ['Anantapur', 'Kurnool'],
  presetRoute = null,
  title = 'Interactive Route & Distance Map',
  subtitle = 'Plan routes, view intermediate stops, detect your current location, and launch turn-by-turn Google Maps navigation.',
  compactControls = false,
}: GoogleMapRoutePanelProps) {
  const [origin, setOrigin] = useState(presetRoute?.origin ?? initialOrigin);
  const [destination, setDestination] = useState(
    presetRoute?.destination ?? initialDestination
  );
  const [travelMode, setTravelMode] = useState<'DRIVE' | 'TRANSIT' | 'WALK'>(
    presetRoute?.travel_mode ?? initialMode
  );
  const [route, setRoute] = useState<MapRouteResult | null>(presetRoute);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [browserApiKey, setBrowserApiKey] = useState(
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? ''
  );
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [geoStatus, setGeoStatus] = useState('');
  const [selectedStop, setSelectedStop] = useState<MapStop | null>(null);
  const [originSuggestions, setOriginSuggestions] = useState<PlaceSuggestion[]>(
    []
  );
  const [destSuggestions, setDestSuggestions] = useState<PlaceSuggestion[]>([]);

  useEffect(() => {
    api
      .getMapsConfig()
      .then((cfg) => {
        if (cfg.browser_api_key) {
          setBrowserApiKey(cfg.browser_api_key);
        }
      })
      .catch(() => {});
  }, []);

  const fetchRoute = async (
    orig = origin,
    dst = destination,
    mode = travelMode,
    stops = initialWaypoints
  ) => {
    if (!orig.trim() || !dst.trim()) return;
    setLoadingRoute(true);
    try {
      const res = await api.computeRoute({
        origin: orig,
        destination: dst,
        travel_mode: mode,
        waypoints: stops,
      });
      setRoute(res.route);
    } finally {
      setLoadingRoute(false);
    }
  };

  useEffect(() => {
    if (presetRoute) {
      setRoute(presetRoute);
      setOrigin(presetRoute.origin);
      setDestination(presetRoute.destination);
      setTravelMode(presetRoute.travel_mode);
    } else {
      setOrigin(initialOrigin);
      setDestination(initialDestination);
      fetchRoute(initialOrigin, initialDestination, initialMode, initialWaypoints);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOrigin, initialDestination, presetRoute]);

  const handlePlaceLookup = async (
    val: string,
    target: 'origin' | 'destination'
  ) => {
    if (target === 'origin') setOrigin(val);
    else setDestination(val);

    if (val.trim().length < 2) {
      if (target === 'origin') setOriginSuggestions([]);
      else setDestSuggestions([]);
      return;
    }
    try {
      const res = await api.searchPlaces(val);
      if (target === 'origin') setOriginSuggestions(res.places.slice(0, 4));
      else setDestSuggestions(res.places.slice(0, 4));
    } catch {
      // Ignore autocomplete lookup errors
    }
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is unavailable in this session.');
      return;
    }
    setGeoStatus('Requesting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
        };
        setUserLocation(coords);
        setGeoStatus(`Current GPS: ${coords.lat}, ${coords.lng}`);
      },
      () => {
        setGeoStatus(
          'Location permission declined — showing route hubs instead.'
        );
      },
      { timeout: 6000 }
    );
  };

  const centerCoords: Coordinates = route
    ? {
        lat: (route.origin_coords.lat + route.destination_coords.lat) / 2,
        lng: (route.origin_coords.lng + route.destination_coords.lng) / 2,
      }
    : { lat: 15.2, lng: 77.9 };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            {title}
          </h2>
          <p className="mt-1 text-xs text-slate-600">{subtitle}</p>
        </div>
        {route && (
          <a
            href={route.google_maps_nav_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Navigation className="h-3.5 w-3.5" />
            Open Navigation in Google Maps
          </a>
        )}
      </div>

      {!compactControls && (
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5 md:grid-cols-[1fr_1fr_140px_auto_auto]">
          <div className="relative">
            <label
              htmlFor="map-origin-input"
              className="mb-1 block text-[11px] font-semibold text-slate-600"
            >
              Starting Location
            </label>
            <input
              id="map-origin-input"
              type="text"
              value={origin}
              onChange={(e) => handlePlaceLookup(e.target.value, 'origin')}
              placeholder="e.g. Bengaluru, Mumbai"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs focus:border-blue-600 focus:outline-none"
            />
            {originSuggestions.length > 0 && (
              <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                {originSuggestions.map((s) => (
                  <button
                    key={s.place_id}
                    type="button"
                    onClick={() => {
                      const chosen = s.city ?? s.description;
                      setOrigin(chosen);
                      setOriginSuggestions([]);
                    }}
                    className="block w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-blue-50"
                  >
                    {s.description}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <label
              htmlFor="map-dest-input"
              className="mb-1 block text-[11px] font-semibold text-slate-600"
            >
              Destination
            </label>
            <input
              id="map-dest-input"
              type="text"
              value={destination}
              onChange={(e) => handlePlaceLookup(e.target.value, 'destination')}
              placeholder="e.g. Hyderabad, Goa, Jaipur"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs focus:border-blue-600 focus:outline-none"
            />
            {destSuggestions.length > 0 && (
              <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                {destSuggestions.map((s) => (
                  <button
                    key={s.place_id}
                    type="button"
                    onClick={() => {
                      const chosen = s.city ?? s.description;
                      setDestination(chosen);
                      setDestSuggestions([]);
                    }}
                    className="block w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-blue-50"
                  >
                    {s.description}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="map-travel-mode"
              className="mb-1 block text-[11px] font-semibold text-slate-600"
            >
              Travel Mode
            </label>
            <select
              id="map-travel-mode"
              value={travelMode}
              onChange={(e) =>
                setTravelMode(e.target.value as 'DRIVE' | 'TRANSIT' | 'WALK')
              }
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="DRIVE">Highway / Bus / Car</option>
              <option value="TRANSIT">Rail / Transit</option>
              <option value="WALK">Local Walking</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => fetchRoute(origin, destination, travelMode, [])}
              disabled={loadingRoute}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Search className="h-3.5 w-3.5" />
              {loadingRoute ? 'Routing...' : 'Show Route'}
            </button>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleDetectLocation}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LocateFixed className="h-3.5 w-3.5 text-blue-600" />
              My Location
            </button>
          </div>
        </div>
      )}

      {geoStatus && (
        <div className="mt-2 text-xs font-medium text-blue-700">{geoStatus}</div>
      )}

      {/* Summary Metrics Strip */}
      {route && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <RouteIcon className="h-4 w-4 text-blue-600" />
            <div>
              <div className="text-[11px] font-semibold text-slate-500">
                Route Distance
              </div>
              <div className="tabular-nums text-sm font-bold text-slate-900">
                {route.distance_km} km
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <Clock className="h-4 w-4 text-blue-600" />
            <div>
              <div className="text-[11px] font-semibold text-slate-500">
                Estimated Duration
              </div>
              <div className="tabular-nums text-sm font-bold text-slate-900">
                {route.duration_text}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <MapPin className="h-4 w-4 text-blue-600" />
            <div>
              <div className="text-[11px] font-semibold text-slate-500">
                Stops &amp; Markers
              </div>
              <div className="truncate text-xs font-semibold text-slate-800">
                {route.waypoints.map((w) => w.name).join(' → ')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Map Viewport (strict non-zero h-[420px]) */}
      <div className="mt-4 h-[420px] w-full overflow-hidden rounded-xl border border-slate-200">
        {browserApiKey && route ? (
          <APIProvider apiKey={browserApiKey}>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={centerCoords}
              defaultZoom={6}
              gestureHandling="cooperative"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '420px' }}
            >
              {route.waypoints.map((stop, idx) => (
                <AdvancedMarker
                  key={`${stop.name}-${idx}`}
                  position={{ lat: stop.lat, lng: stop.lng }}
                  onClick={() => setSelectedStop(stop)}
                >
                  <Pin
                    background={
                      stop.type === 'origin'
                        ? '#059669'
                        : stop.type === 'destination'
                        ? '#DC2626'
                        : '#1D4ED8'
                    }
                    borderColor="#FFFFFF"
                    glyphColor="#FFFFFF"
                  />
                </AdvancedMarker>
              ))}

              {userLocation && (
                <AdvancedMarker position={userLocation}>
                  <Pin
                    background="#0284C7"
                    borderColor="#FFFFFF"
                    glyphColor="#FFFFFF"
                  />
                </AdvancedMarker>
              )}

              {selectedStop && (
                <InfoWindow
                  position={{ lat: selectedStop.lat, lng: selectedStop.lng }}
                  onCloseClick={() => setSelectedStop(null)}
                >
                  <div className="text-xs text-slate-900">
                    <div className="font-bold">{selectedStop.name}</div>
                    <div className="text-slate-600">
                      {selectedStop.type.toUpperCase()}
                    </div>
                  </div>
                </InfoWindow>
              )}

              <LiveRoutesPolyline
                originCoords={route.origin_coords}
                destinationCoords={route.destination_coords}
                travelMode={route.travel_mode}
              />
              <MapBoundsFitter waypoints={route.waypoints} />
            </GoogleMap>
          </APIProvider>
        ) : route ? (
          <InteractiveCorridorCanvas
            route={route}
            userLocation={userLocation}
            selectedStop={selectedStop}
            onSelectStop={setSelectedStop}
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-slate-50 text-xs text-slate-500">
            Loading route geometry...
          </div>
        )}
      </div>
    </section>
  );
}
