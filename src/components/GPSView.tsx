import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  ArrowUpDown,
  Bike,
  Bookmark,
  Briefcase,
  Bus,
  Car,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Compass,
  Crosshair,
  Footprints,
  GraduationCap,
  History,
  Hotel,
  Landmark,
  Layers,
  LocateFixed,
  MapPin,
  Menu,
  Minus,
  MousePointerClick,
  Navigation,
  Pause,
  PersonStanding,
  Phone,
  Pill,
  Play,
  Plus,
  RotateCcw,
  Search,
  Smartphone,
  Star,
  Sun,
  TrainFront,
  Utensils,
  X,
} from 'lucide-react';
import { CENTRAL_BUILDINGS } from '../data/campusData';
import { Building, User } from '../types';
import { ThemeToggle, useTheme } from '../context/ThemeContext';

interface GPSViewProps {
  onBackToDashboard: () => void;
  initialSearchQuery?: string;
  user?: User | null;
}

type MapLayerType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';
type TravelModeKey = 'DRIVING' | 'WALKING' | 'TWO_WHEELER' | 'TRANSIT';
type SidebarTab = 'explore' | 'saved' | 'recents' | 'directions';

interface LocationPoint {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  placeId?: string;
  rating?: number | null;
  userRatingCount?: number | null;
  category?: string;
  photoUrl?: string;
  phone?: string | null;
  website?: string | null;
  isOpenNow?: boolean | null;
  openingHoursText?: string[];
  source: 'campus' | 'google_place' | 'gps' | 'map_click';
}

interface ComputedRouteStep {
  instruction: string;
  distanceText: string;
  distanceMeters: number;
  durationText: string;
  maneuver: string;
  startLatLng?: google.maps.LatLngLiteral;
}

interface ComputedRouteInfo {
  index: number;
  summary: string;
  distanceMeters: number;
  distanceText: string;
  durationSeconds: number;
  durationText: string;
  path: google.maps.LatLngLiteral[];
  bounds?: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  steps: ComputedRouteStep[];
  labels: string[];
}

const MIOTSO_CENTER: google.maps.LatLngLiteral = { lat: 5.7602, lng: 0.0534 };
const DEFAULT_ZOOM = 16;

const RECENTS_STORAGE_KEY = 'central_mall_gps_recent_places_v2';
const SAVED_STORAGE_KEY = 'central_mall_gps_saved_places_v2';

const DEFAULT_RECENT_ITEMS: LocationPoint[] = [
  {
    id: 'campus-miotso-hub',
    name: 'Central University Miotso',
    address: 'Accra - Aflao Rd, Miotso, Greater Accra',
    lat: 5.7602,
    lng: 0.0534,
    category: 'University Campus',
    openingHoursText: ['Open 24 hours'],
    isOpenNow: true,
    source: 'campus',
  },
  {
    id: 'senate-1',
    name: 'Senate & Administration Block',
    address: 'Central University, Miotso Campus',
    lat: 5.7624,
    lng: 0.0533,
    category: 'Administrative',
    openingHoursText: ['Mon - Fri: 8:00 AM - 5:00 PM'],
    source: 'campus',
  },
  {
    id: 'trinity-hall',
    name: 'Trinity Hall (Male Hostel)',
    address: 'Eastern Quadrant, Central University Miotso',
    lat: 5.7584,
    lng: 0.0552,
    category: 'Hostels',
    openingHoursText: ['Open 24 hours'],
    isOpenNow: true,
    source: 'campus',
  },
  {
    id: 'clinic-1',
    name: 'Central University Clinic (University Hospital)',
    address: 'Miotso Campus, near Trinity Hall',
    lat: 5.7612,
    lng: 0.0518,
    category: 'Medical',
    openingHoursText: ['Open 24 hours'],
    isOpenNow: true,
    source: 'campus',
  },
];

interface CategoryChipConfig {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  includedTypes?: string[];
}

const CATEGORY_CHIPS: CategoryChipConfig[] = [
  { id: 'restaurants', label: 'Restaurants', icon: Utensils, includedTypes: ['restaurant', 'cafe', 'fast_food_restaurant'] },
  { id: 'hotels', label: 'Hotels', icon: Hotel, includedTypes: ['lodging', 'hotel', 'guest_house'] },
  { id: 'things', label: 'Things to do', icon: Compass, includedTypes: ['tourist_attraction', 'park', 'shopping_mall'] },
  { id: 'museums', label: 'Museums', icon: Landmark, includedTypes: ['museum', 'art_gallery'] },
  { id: 'transit', label: 'Transit', icon: TrainFront, includedTypes: ['bus_station', 'transit_station', 'bus_stop'] },
  { id: 'pharmacies', label: 'Pharmacies', icon: Pill, includedTypes: ['pharmacy', 'drugstore', 'hospital'] },
  { id: 'atms', label: 'ATMs', icon: Landmark, includedTypes: ['atm', 'bank'] },
  { id: 'campus', label: 'Campus Halls', icon: GraduationCap },
];

function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  const text =
    typeof err === 'string'
      ? err
      : `${(err as any)?.code || ''} ${(err as any)?.status || ''} ${(err as any)?.message || ''}`;
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceededError') ||
    text.includes('429')
  );
}

function triggerQuotaWarning(err: unknown) {
  if (isQuotaError(err)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '1 min';
  const totalMins = Math.max(1, Math.round(seconds / 60));
  if (totalMins < 60) return `${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;
  return remMins > 0 ? `${hrs} hr ${remMins} min` : `${hrs} hr`;
}

function buildingToLocationPoint(b: Building): LocationPoint {
  return {
    id: b.id,
    name: b.name,
    address: `Central University Miotso (${b.code})`,
    lat: b.lat,
    lng: b.lng,
    category: b.category,
    photoUrl: b.image,
    openingHoursText: [b.openingHours],
    source: 'campus',
  };
}

function haversineMeters(a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral): number {
  const R = 6371000;
  const p1 = (a.lat * Math.PI) / 180;
  const p2 = (b.lat * Math.PI) / 180;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinA =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(sinA), Math.sqrt(1 - sinA));
}

function extractLatLng(loc: any): google.maps.LatLngLiteral | undefined {
  if (!loc) return undefined;
  const target = loc.latLng || loc;
  if (typeof target.lat === 'function' && typeof target.lng === 'function') {
    return { lat: target.lat(), lng: target.lng() };
  }
  if (typeof target.lat === 'number' && typeof target.lng === 'number') {
    return { lat: target.lat, lng: target.lng };
  }
  if (typeof target.latitude === 'number' && typeof target.longitude === 'number') {
    return { lat: target.latitude, lng: target.longitude };
  }
  return undefined;
}

function decodePolylineString(encoded: string): google.maps.LatLngLiteral[] {
  const poly: google.maps.LatLngLiteral[] = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let b: number;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    poly.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return poly;
}

async function placeInstanceToLocationPoint(place: google.maps.places.Place): Promise<LocationPoint | null> {
  const loc = place.location;
  if (!loc) return null;
  const lat = typeof loc.lat === 'function' ? loc.lat() : (loc as any).lat;
  const lng = typeof loc.lng === 'function' ? loc.lng() : (loc as any).lng;

  let photoUrl: string | undefined;
  try {
    if (place.photos && place.photos.length > 0) {
      photoUrl = place.photos[0].getURI({ maxWidth: 640 });
    }
  } catch {
    photoUrl = undefined;
  }

  return {
    id: `place-${place.id}`,
    placeId: place.id,
    name: place.displayName || 'Selected Place',
    address: place.shortFormattedAddress || place.formattedAddress || 'Miotso, Greater Accra, Ghana',
    lat,
    lng,
    rating: place.rating ?? null,
    userRatingCount: place.userRatingCount ?? null,
    category: place.primaryTypeDisplayName || place.types?.[0]?.replace(/_/g, ' ') || 'Place',
    photoUrl,
    phone: place.nationalPhoneNumber || place.internationalPhoneNumber || null,
    website: place.websiteURI || null,
    openingHoursText: place.regularOpeningHours?.weekdayDescriptions || undefined,
    source: 'google_place',
  };
}

interface InnerMapContentProps {
  isDark: boolean;
  user?: User | null;
  initialSearchQuery?: string;
  onBackToDashboard: () => void;
}

const InnerMapsExperience: React.FC<InnerMapContentProps> = ({
  isDark,
  user,
  initialSearchQuery = '',
  onBackToDashboard,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const streetViewLib = useMapsLibrary('streetView');

  // Navigation & UI panels state
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('explore');
  const [isPanelOpen, setIsPanelOpen] = useState<boolean>(true);
  const [showMoreRecents, setShowMoreRecents] = useState<boolean>(false);
  const [showLayersPopover, setShowLayersPopover] = useState<boolean>(false);
  const [mapType, setMapType] = useState<MapLayerType>('roadmap');
  const [showTrafficLayer, setShowTrafficLayer] = useState<boolean>(false);
  const [showCampusPins, setShowCampusPins] = useState<boolean>(true);

  // Weather chip for "This area"
  const [areaTempC, setAreaTempC] = useState<number>(29);

  // Search & Autocomplete state
  const [searchText, setSearchText] = useState<string>(initialSearchQuery);
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
  const [searchSuggestions, setSearchSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isSearchingAutocomplete, setIsSearchingAutocomplete] = useState<boolean>(false);
  const searchSessionRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  // Category chips / nearby results state
  const [activeCategoryChip, setActiveCategoryChip] = useState<string | null>(null);
  const [nearbyResults, setNearbyResults] = useState<LocationPoint[]>([]);
  const [isLoadingNearby, setIsLoadingNearby] = useState<boolean>(false);

  // Selected Place / Marker state
  const [selectedPlace, setSelectedPlace] = useState<LocationPoint | null>(null);
  const [infoWindowTarget, setInfoWindowTarget] = useState<LocationPoint | null>(null);

  // Saved & Recents persisted in localStorage
  const [savedPlaces, setSavedPlaces] = useState<LocationPoint[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [DEFAULT_RECENT_ITEMS[0]];
    } catch {
      return [DEFAULT_RECENT_ITEMS[0]];
    }
  });
  const [recentPlaces, setRecentPlaces] = useState<LocationPoint[]>(() => {
    try {
      const raw = localStorage.getItem(RECENTS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : DEFAULT_RECENT_ITEMS;
    } catch {
      return DEFAULT_RECENT_ITEMS;
    }
  });

  // Live GPS User location
  const [userGpsPos, setUserGpsPos] = useState<google.maps.LatLngLiteral | null>(null);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);

  // Point-to-Point Directions & Navigation state
  const [originQuery, setOriginQuery] = useState<string>('');
  const [destQuery, setDestQuery] = useState<string>('');
  const [originPoint, setOriginPoint] = useState<LocationPoint | null>(null);
  const [destPoint, setDestPoint] = useState<LocationPoint | null>(null);
  const [activeRouteField, setActiveRouteField] = useState<'origin' | 'destination' | null>(null);
  const [routeSuggestions, setRouteSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const routeSessionRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVING');
  const [computedRoutes, setComputedRoutes] = useState<ComputedRouteInfo[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);
  const [isComputingRoute, setIsComputingRoute] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [mapPickMode, setMapPickMode] = useState<'origin' | 'destination' | null>(null);

  // Animated Turn-by-Turn Navigation simulation along computed route
  const [isLiveNavigating, setIsLiveNavigating] = useState<boolean>(false);
  const [navProgress, setNavProgress] = useState<number>(0);
  const [navStepIndex, setNavStepIndex] = useState<number>(0);
  const [trackerPos, setTrackerPos] = useState<google.maps.LatLngLiteral | null>(null);
  const navAnimRef = useRef<number | null>(null);

  // Street View modal state
  const [streetViewOpen, setStreetViewOpen] = useState<boolean>(false);
  const [streetViewTarget, setStreetViewTarget] = useState<google.maps.LatLngLiteral>(MIOTSO_CENTER);
  const [streetViewError, setStreetViewError] = useState<string | null>(null);
  const streetViewDivRef = useRef<HTMLDivElement | null>(null);
  const streetViewPanoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);

  // Polyline & TrafficLayer refs
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);

  // Sync saved & recents
  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedPlaces));
    } catch {}
  }, [savedPlaces]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENTS_STORAGE_KEY, JSON.stringify(recentPlaces));
    } catch {}
  }, [recentPlaces]);

  // Fetch lightweight Miotso current weather for "This area" card
  useEffect(() => {
    fetch('https://api.open-meteo.com/v1/forecast?latitude=5.7602&longitude=0.0534&current=temperature_2m')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const temp = data?.current?.temperature_2m;
        if (typeof temp === 'number' && Number.isFinite(temp)) {
          setAreaTempC(Math.round(temp));
        }
      })
      .catch(() => {});
  }, []);

  // Toggle live Google TrafficLayer
  useEffect(() => {
    if (!map || !mapsLib) return;
    if (showTrafficLayer) {
      if (!trafficLayerRef.current) {
        trafficLayerRef.current = new mapsLib.TrafficLayer();
      }
      trafficLayerRef.current.setMap(map);
    } else if (trafficLayerRef.current) {
      trafficLayerRef.current.setMap(null);
    }
    return () => {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
      }
    };
  }, [map, mapsLib, showTrafficLayer]);

  // Add place to Recent history
  const recordRecentPlace = useCallback((pt: LocationPoint) => {
    setRecentPlaces((prev) => {
      const filtered = prev.filter(
        (item) => item.id !== pt.id && item.name.toLowerCase() !== pt.name.toLowerCase()
      );
      return [pt, ...filtered].slice(0, 12);
    });
  }, []);

  // Toggle Saved / Starred place
  const toggleSavePlace = useCallback((pt: LocationPoint) => {
    setSavedPlaces((prev) => {
      const exists = prev.some((item) => item.id === pt.id);
      if (exists) return prev.filter((item) => item.id !== pt.id);
      return [pt, ...prev];
    });
  }, []);

  const isPlaceSaved = useCallback(
    (id?: string) => !!id && savedPlaces.some((s) => s.id === id),
    [savedPlaces]
  );

  // Instant matching against curated Central University Miotso campus buildings
  const matchingCampusBuildings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return [];
    return CENTRAL_BUILDINGS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    ).map(buildingToLocationPoint);
  }, [searchText]);

  const matchingRouteCampusBuildings = useMemo(() => {
    const q = (activeRouteField === 'origin' ? originQuery : destQuery).trim().toLowerCase();
    if (!q) return CENTRAL_BUILDINGS.slice(0, 5).map(buildingToLocationPoint);
    return CENTRAL_BUILDINGS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    )
      .slice(0, 6)
      .map(buildingToLocationPoint);
  }, [activeRouteField, originQuery, destQuery]);

  // Modern Google Places API (New) Autocomplete for Main Search Box
  useEffect(() => {
    if (!placesLib || sidebarTab === 'directions') return;
    const trimmed = searchText.trim();
    if (trimmed.length < 2) {
      setSearchSuggestions([]);
      setIsSearchingAutocomplete(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        setIsSearchingAutocomplete(true);
        if (!searchSessionRef.current) {
          searchSessionRef.current = new placesLib.AutocompleteSessionToken();
        }
        const center = map?.getCenter()?.toJSON() || MIOTSO_CENTER;
        const { suggestions } = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: searchSessionRef.current,
          includedRegionCodes: ['gh'],
          locationBias: {
            center,
            radius: 30000,
          },
        });
        if (!cancelled) {
          setSearchSuggestions(suggestions || []);
        }
      } catch (err) {
        triggerQuotaWarning(err);
      } finally {
        if (!cancelled) setIsSearchingAutocomplete(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, searchText, map, sidebarTab]);

  // Modern Google Places API (New) Autocomplete for Directions Origin / Destination Inputs
  useEffect(() => {
    if (!placesLib || !activeRouteField) return;
    const q = (activeRouteField === 'origin' ? originQuery : destQuery).trim();
    if (q.length < 2 || q === 'My Current Location') {
      setRouteSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        if (!routeSessionRef.current) {
          routeSessionRef.current = new placesLib.AutocompleteSessionToken();
        }
        const center = map?.getCenter()?.toJSON() || MIOTSO_CENTER;
        const { suggestions } = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: q,
          sessionToken: routeSessionRef.current,
          includedRegionCodes: ['gh'],
          locationBias: { center, radius: 40000 },
        });
        if (!cancelled) {
          setRouteSuggestions(suggestions || []);
        }
      } catch (err) {
        triggerQuotaWarning(err);
      }
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, activeRouteField, originQuery, destQuery, map]);

  // Select a main Search Place or Campus Building
  const focusLocation = useCallback(
    (pt: LocationPoint, openDetails = true) => {
      setSelectedPlace(openDetails ? pt : null);
      setInfoWindowTarget(pt);
      recordRecentPlace(pt);
      if (map) {
        map.panTo({ lat: pt.lat, lng: pt.lng });
        const z = map.getZoom() || DEFAULT_ZOOM;
        if (z < 16) map.setZoom(17);
      }
      setIsPanelOpen(true);
    },
    [map, recordRecentPlace]
  );

  // Handle clicking Google Place Autocomplete Suggestion (Main Search)
  const handleSelectSearchSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'shortFormattedAddress',
            'location',
            'viewport',
            'rating',
            'userRatingCount',
            'regularOpeningHours',
            'nationalPhoneNumber',
            'websiteURI',
            'primaryTypeDisplayName',
            'types',
            'photos',
          ],
        });
        searchSessionRef.current = null;
        setSearchSuggestions([]);
        setIsSearchFocused(false);

        const pt = await placeInstanceToLocationPoint(place);
        if (pt) {
          setSearchText(pt.name);
          focusLocation(pt, true);
          if (map && place.viewport) {
            map.fitBounds(place.viewport);
          }
        }
      } catch (err) {
        triggerQuotaWarning(err);
      }
    },
    [focusLocation, map]
  );

  // Triggered on initialSearchQuery from Dashboard if provided
  useEffect(() => {
    if (!initialSearchQuery.trim() || !map) return;
    const match = CENTRAL_BUILDINGS.find(
      (b) =>
        b.name.toLowerCase().includes(initialSearchQuery.trim().toLowerCase()) ||
        b.code.toLowerCase().includes(initialSearchQuery.trim().toLowerCase())
    );
    if (match) {
      focusLocation(buildingToLocationPoint(match), true);
    }
  }, [initialSearchQuery, map, focusLocation]);

  // Handle Category Filter Chip Click (`Place.searchNearby`)
  const handleSelectCategoryChip = useCallback(
    async (chip: CategoryChipConfig) => {
      if (activeCategoryChip === chip.id) {
        setActiveCategoryChip(null);
        setNearbyResults([]);
        return;
      }

      setActiveCategoryChip(chip.id);
      setSidebarTab('explore');
      setIsPanelOpen(true);
      setSelectedPlace(null);

      if (chip.id === 'campus') {
        const campusPts = CENTRAL_BUILDINGS.map(buildingToLocationPoint);
        setNearbyResults(campusPts);
        return;
      }

      if (!placesLib || !chip.includedTypes) return;

      try {
        setIsLoadingNearby(true);
        const center = map?.getCenter()?.toJSON() || MIOTSO_CENTER;
        const { places } = await placesLib.Place.searchNearby({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'shortFormattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'regularOpeningHours',
            'nationalPhoneNumber',
            'websiteURI',
            'primaryTypeDisplayName',
            'types',
            'photos',
          ],
          locationRestriction: {
            center,
            radius: 4500,
          },
          includedTypes: chip.includedTypes,
          maxResultCount: 15,
        });

        const converted: LocationPoint[] = [];
        for (const p of places || []) {
          const lp = await placeInstanceToLocationPoint(p);
          if (lp) converted.push(lp);
        }
        setNearbyResults(converted);

        if (map && converted.length > 0) {
          const bounds = new google.maps.LatLngBounds();
          converted.forEach((c) => bounds.extend({ lat: c.lat, lng: c.lng }));
          map.fitBounds(bounds, { top: 80, bottom: 60, left: 430, right: 60 });
        }
      } catch (err) {
        triggerQuotaWarning(err);
        setNearbyResults([]);
      } finally {
        setIsLoadingNearby(false);
      }
    },
    [activeCategoryChip, placesLib, map]
  );

  // Browser Geolocation ("Locate Me" / Origin GPS)
  const locateUserGps = useCallback(
    (setAsOrigin = false) => {
      if (!navigator.geolocation) {
        setGpsStatusMsg('Geolocation unavailable on this device.');
        return;
      }
      setGpsStatusMsg('Locating your position...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserGpsPos(coords);
          setGpsStatusMsg('GPS lock active');
          if (map) {
            map.panTo(coords);
            map.setZoom(17);
          }
          if (setAsOrigin) {
            const pt: LocationPoint = {
              id: 'user-gps-origin',
              name: 'My Current Location',
              address: `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
              lat: coords.lat,
              lng: coords.lng,
              source: 'gps',
            };
            setOriginPoint(pt);
            setOriginQuery('My Current Location');
          }
          window.setTimeout(() => setGpsStatusMsg(null), 2600);
        },
        () => {
          // Fallback politely to Trinity Hall / Central Miotso center if permission denied
          const fallbackCoords = { lat: 5.7584, lng: 0.0552 };
          setUserGpsPos(fallbackCoords);
          setGpsStatusMsg('Using Miotso Campus GPS');
          if (map) {
            map.panTo(fallbackCoords);
          }
          if (setAsOrigin) {
            setOriginPoint({
              id: 'user-gps-fallback',
              name: 'My Campus Position (Trinity Hall)',
              address: 'Central University Miotso',
              lat: fallbackCoords.lat,
              lng: fallbackCoords.lng,
              source: 'gps',
            });
            setOriginQuery('My Campus Position (Trinity Hall)');
          }
          window.setTimeout(() => setGpsStatusMsg(null), 2600);
        },
        { enableHighAccuracy: true, timeout: 7000 }
      );
    },
    [map]
  );

  // Open Directions Planner towards a target destination (or empty)
  const openDirectionsTo = useCallback(
    (target?: LocationPoint, role: 'origin' | 'destination' = 'destination') => {
      setSidebarTab('directions');
      setIsPanelOpen(true);
      setIsLiveNavigating(false);

      if (target) {
        if (role === 'destination') {
          setDestPoint(target);
          setDestQuery(target.name);
          if (!originPoint) {
            if (userGpsPos) {
              setOriginPoint({
                id: 'gps-start',
                name: 'My Current Location',
                address: `${userGpsPos.lat.toFixed(5)}, ${userGpsPos.lng.toFixed(5)}`,
                lat: userGpsPos.lat,
                lng: userGpsPos.lng,
                source: 'gps',
              });
              setOriginQuery('My Current Location');
            } else {
              const gate = buildingToLocationPoint(CENTRAL_BUILDINGS[10]); // Main Gate default starting point if no GPS yet
              setOriginPoint(gate);
              setOriginQuery(gate.name);
            }
          }
        } else {
          setOriginPoint(target);
          setOriginQuery(target.name);
        }
      } else if (!originPoint && userGpsPos) {
        setOriginPoint({
          id: 'gps-start',
          name: 'My Current Location',
          address: `${userGpsPos.lat.toFixed(5)}, ${userGpsPos.lng.toFixed(5)}`,
          lat: userGpsPos.lat,
          lng: userGpsPos.lng,
          source: 'gps',
        });
        setOriginQuery('My Current Location');
      }
    },
    [originPoint, userGpsPos]
  );

  // Select Route Origin / Destination from Autocomplete
  const handleSelectRouteSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!suggestion.placePrediction || !activeRouteField) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'shortFormattedAddress', 'location'],
        });
        routeSessionRef.current = null;
        const pt = await placeInstanceToLocationPoint(place);
        if (pt) {
          if (activeRouteField === 'origin') {
            setOriginPoint(pt);
            setOriginQuery(pt.name);
          } else {
            setDestPoint(pt);
            setDestQuery(pt.name);
          }
          setRouteSuggestions([]);
          setActiveRouteField(null);
        }
      } catch (err) {
        triggerQuotaWarning(err);
      }
    },
    [activeRouteField]
  );

  // Clear drawn polylines helper
  const clearPolylines = useCallback(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
  }, []);

  // Compute Real Point-to-Point Route using modern `Route.computeRoutes()` (+ REST proxy fallback)
  useEffect(() => {
    if (sidebarTab !== 'directions' || !originPoint || !destPoint) {
      if (!originPoint || !destPoint) {
        clearPolylines();
        setComputedRoutes([]);
      }
      return;
    }

    let cancelled = false;

    const computeNavigationRoutes = async () => {
      setIsComputingRoute(true);
      setRouteError(null);
      setIsLiveNavigating(false);
      setNavProgress(0);
      setNavStepIndex(0);
      setTrackerPos(null);

      try {
        let parsedRoutes: ComputedRouteInfo[] = [];

        if (routesLib?.Route?.computeRoutes) {
          const request: google.maps.routes.ComputeRoutesRequest = {
            origin:
              placesLib && originPoint.placeId
                ? new placesLib.Place({ id: originPoint.placeId })
                : { lat: originPoint.lat, lng: originPoint.lng },
            destination:
              placesLib && destPoint.placeId
                ? new placesLib.Place({ id: destPoint.placeId })
                : { lat: destPoint.lat, lng: destPoint.lng },
            travelMode,
            computeAlternativeRoutes: true,
            fields: [
              'path',
              'distanceMeters',
              'durationMillis',
              'viewport',
              'legs',
              'localizedValues',
              'routeLabels',
              'description',
            ],
            ...(travelMode === 'DRIVING' || travelMode === 'TWO_WHEELER'
              ? { routingPreference: 'TRAFFIC_AWARE' as google.maps.routes.RoutingPreferenceString }
              : {}),
          };

          const { routes } = await routesLib.Route.computeRoutes(request);
          if (routes && routes.length > 0) {
            parsedRoutes = routes.map((r, idx) => {
              const pathPts: google.maps.LatLngLiteral[] = (r.path || [])
                .map((p) => extractLatLng(p))
                .filter((p): p is google.maps.LatLngLiteral => !!p);

              const leg = r.legs?.[0];
              const steps: ComputedRouteStep[] = (leg?.steps || []).map((st) => ({
                instruction: (st.instructions || 'Continue along route').replace(/<[^>]*>/g, ''),
                distanceText: st.localizedValues?.distance || formatDistanceMeters(st.distanceMeters || 0),
                distanceMeters: st.distanceMeters || 0,
                durationText:
                  st.localizedValues?.staticDuration ||
                  formatDurationSeconds((st.staticDurationMillis || 0) / 1000),
                maneuver: st.maneuver || 'STRAIGHT',
                startLatLng: extractLatLng(st.startLocation),
              }));

              const distMeters = r.distanceMeters ?? leg?.distanceMeters ?? 0;
              const durSeconds = Math.round(((r.durationMillis ?? leg?.durationMillis ?? 60000) || 60000) / 1000);
              const vp = r.viewport?.toJSON?.();

              return {
                index: idx,
                summary: r.description || `Via route ${idx + 1}`,
                distanceMeters: distMeters,
                distanceText: r.localizedValues?.distance || formatDistanceMeters(distMeters),
                durationSeconds: durSeconds,
                durationText: r.localizedValues?.duration || formatDurationSeconds(durSeconds),
                path: pathPts.length > 1 ? pathPts : [{ lat: originPoint.lat, lng: originPoint.lng }, { lat: destPoint.lat, lng: destPoint.lng }],
                bounds: vp,
                steps:
                  steps.length > 0
                    ? steps
                    : [
                        {
                          instruction: `Head from ${originPoint.name} toward ${destPoint.name}`,
                          distanceText: formatDistanceMeters(distMeters),
                          distanceMeters: distMeters,
                          durationText: formatDurationSeconds(durSeconds),
                          maneuver: 'DEPART',
                          startLatLng: { lat: originPoint.lat, lng: originPoint.lng },
                        },
                      ],
                labels: (r.routeLabels || []).map(String),
              };
            });
          }
        }

        // Server-side Routes API v2 proxy fallback if SDK returned empty
        if (parsedRoutes.length === 0) {
          const proxyRes = await fetch('/api/maps/compute-routes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              origin: { lat: originPoint.lat, lng: originPoint.lng },
              destination: { lat: destPoint.lat, lng: destPoint.lng },
              travelMode,
              computeAlternativeRoutes: true,
            }),
          });
          if (proxyRes.status === 429) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            throw new Error('RESOURCE_EXHAUSTED');
          }
          const proxyJson = await proxyRes.json();
          if (proxyJson.success && Array.isArray(proxyJson.routes) && proxyJson.routes.length > 0) {
            parsedRoutes = proxyJson.routes.map((r: any, idx: number) => {
              const decoded = r.polyline?.encodedPolyline
                ? decodePolylineString(r.polyline.encodedPolyline)
                : [{ lat: originPoint.lat, lng: originPoint.lng }, { lat: destPoint.lat, lng: destPoint.lng }];
              const distMeters = Number(r.distanceMeters || 0);
              const durSec = Number(String(r.duration || '60s').replace('s', '')) || 60;
              const rawSteps = r.legs?.[0]?.steps || [];
              const steps: ComputedRouteStep[] = rawSteps.map((st: any) => ({
                instruction: st.navigationInstruction?.instructions || 'Continue along route',
                distanceText: formatDistanceMeters(Number(st.distanceMeters || 0)),
                distanceMeters: Number(st.distanceMeters || 0),
                durationText: formatDurationSeconds(
                  Number(String(st.staticDuration || '30s').replace('s', '')) || 30
                ),
                maneuver: st.navigationInstruction?.maneuver || 'STRAIGHT',
                startLatLng: extractLatLng(st.startLocation),
              }));
              return {
                index: idx,
                summary: r.description || `Route ${idx + 1}`,
                distanceMeters: distMeters,
                distanceText: formatDistanceMeters(distMeters),
                durationSeconds: durSec,
                durationText: formatDurationSeconds(durSec),
                path: decoded,
                steps,
                labels: r.routeLabels || [],
              };
            });
          }
        }

        if (!cancelled) {
          if (parsedRoutes.length === 0) {
            setRouteError('No drivable/walkable road route found between these points.');
            setComputedRoutes([]);
            clearPolylines();
          } else {
            setComputedRoutes(parsedRoutes);
            setSelectedRouteIndex(0);
          }
        }
      } catch (err: any) {
        triggerQuotaWarning(err);
        if (!cancelled) {
          setRouteError(
            isQuotaError(err)
              ? 'Maps routing quota reached.'
              : 'Unable to calculate route between these locations. Try choosing nearby roads or landmarks.'
          );
          setComputedRoutes([]);
          clearPolylines();
        }
      } finally {
        if (!cancelled) setIsComputingRoute(false);
      }
    };

    computeNavigationRoutes();

    return () => {
      cancelled = true;
    };
  }, [sidebarTab, originPoint, destPoint, travelMode, routesLib, clearPolylines]);

  // Render Active & Alternative Polylines on Map
  useEffect(() => {
    clearPolylines();
    if (!map || sidebarTab !== 'directions' || computedRoutes.length === 0) return;

    const bounds = new google.maps.LatLngBounds();

    // Draw inactive alternatives underneath first
    computedRoutes.forEach((route, idx) => {
      if (idx === selectedRouteIndex) return;
      const altPoly = new google.maps.Polyline({
        path: route.path,
        geodesic: true,
        strokeColor: isDark ? '#64748b' : '#94a3b8',
        strokeOpacity: 0.78,
        strokeWeight: 6,
        zIndex: 10,
        map,
      });
      altPoly.addListener('click', () => setSelectedRouteIndex(idx));
      polylinesRef.current.push(altPoly);
    });

    // Draw active route casing + Google Blue line on top
    const activeRoute = computedRoutes[selectedRouteIndex] || computedRoutes[0];
    if (activeRoute) {
      const casing = new google.maps.Polyline({
        path: activeRoute.path,
        geodesic: true,
        strokeColor: '#1557b0',
        strokeOpacity: 0.95,
        strokeWeight: 9,
        zIndex: 20,
        map,
      });
      const mainLine = new google.maps.Polyline({
        path: activeRoute.path,
        geodesic: true,
        strokeColor: '#4285f4',
        strokeOpacity: 1,
        strokeWeight: 5.5,
        zIndex: 25,
        map,
      });
      polylinesRef.current.push(casing, mainLine);

      activeRoute.path.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, {
        top: 90,
        bottom: 60,
        left: window.innerWidth >= 640 ? 460 : 24,
        right: 60,
      });
    }

    return () => {
      clearPolylines();
    };
  }, [map, sidebarTab, computedRoutes, selectedRouteIndex, isDark, clearPolylines]);

  // Animated Turn-by-Turn Navigation Playback along Active Polyline
  useEffect(() => {
    if (!isLiveNavigating) {
      if (navAnimRef.current) window.cancelAnimationFrame(navAnimRef.current);
      return;
    }

    const activeRoute = computedRoutes[selectedRouteIndex] || computedRoutes[0];
    if (!activeRoute || activeRoute.path.length < 2) return;

    const path = activeRoute.path;
    const totalPts = path.length;
    let startTs: number | null = null;
    const durationMs = Math.min(28000, Math.max(9000, totalPts * 250));

    const tick = (now: number) => {
      if (startTs === null) startTs = now;
      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / durationMs);
      setNavProgress(Math.round(t * 100));

      const exactIdx = t * (totalPts - 1);
      const low = Math.floor(exactIdx);
      const high = Math.min(totalPts - 1, low + 1);
      const frac = exactIdx - low;

      const lat = path[low].lat + (path[high].lat - path[low].lat) * frac;
      const lng = path[low].lng + (path[high].lng - path[low].lng) * frac;
      const pos = { lat, lng };
      setTrackerPos(pos);

      if (activeRoute.steps.length > 0) {
        const sIdx = Math.min(
          activeRoute.steps.length - 1,
          Math.floor(t * activeRoute.steps.length)
        );
        setNavStepIndex(sIdx);
      }

      if (map && high % 4 === 0) {
        map.panTo(pos);
      }

      if (t < 1) {
        navAnimRef.current = window.requestAnimationFrame(tick);
      } else {
        setIsLiveNavigating(false);
      }
    };

    navAnimRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (navAnimRef.current) window.cancelAnimationFrame(navAnimRef.current);
    };
  }, [isLiveNavigating, computedRoutes, selectedRouteIndex, map]);

  // Street View Panorama Mounting
  useEffect(() => {
    if (!streetViewOpen || !streetViewDivRef.current || !streetViewLib) return;
    setStreetViewError(null);

    const svService = new streetViewLib.StreetViewService();
    svService.getPanorama(
      {
        location: streetViewTarget,
        radius: 500,
      },
      (data, status) => {
        if (!streetViewDivRef.current) return;
        if (status === 'OK' && data?.location?.latLng) {
          streetViewPanoramaRef.current = new streetViewLib.StreetViewPanorama(streetViewDivRef.current, {
            position: data.location.latLng,
            pov: { heading: 110, pitch: 5 },
            zoom: 1,
            addressControl: true,
            linksControl: true,
            panControl: true,
            enableCloseButton: false,
          });
        } else {
          setStreetViewError(
            'Street View imagery is not available for this exact interior road segment. Try selecting a location along the Accra - Aflao Highway.'
          );
        }
      }
    );

    return () => {
      streetViewPanoramaRef.current = null;
    };
  }, [streetViewOpen, streetViewTarget, streetViewLib]);

  const handleOpenStreetViewAt = useCallback(
    (pt?: google.maps.LatLngLiteral) => {
      const target =
        pt ||
        (selectedPlace ? { lat: selectedPlace.lat, lng: selectedPlace.lng } : null) ||
        map?.getCenter()?.toJSON() || { lat: 5.7635, lng: 0.0507 };
      setStreetViewTarget(target);
      setStreetViewOpen(true);
    },
    [selectedPlace, map]
  );

  // Map click handler (for Pick-Origin / Pick-Dest or selecting POI / dismissing infoWindow)
  const handleMapClick = useCallback(
    (e: any) => {
      const latLng = e?.detail?.latLng;
      if (mapPickMode && latLng) {
        const picked: LocationPoint = {
          id: `picked-${Date.now()}`,
          name: `Pinned Point (${latLng.lat.toFixed(4)}, ${latLng.lng.toFixed(4)})`,
          address: `Miotso / Greater Accra (${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)})`,
          lat: latLng.lat,
          lng: latLng.lng,
          source: 'map_click',
        };
        if (mapPickMode === 'origin') {
          setOriginPoint(picked);
          setOriginQuery(picked.name);
        } else {
          setDestPoint(picked);
          setDestQuery(picked.name);
        }
        setMapPickMode(null);
        return;
      }

      setInfoWindowTarget(null);
      setShowLayersPopover(false);
      setIsSearchFocused(false);
    },
    [mapPickMode]
  );

  // Zoom controls
  const handleZoomIn = () => {
    if (!map) return;
    map.setZoom((map.getZoom() || DEFAULT_ZOOM) + 1);
  };
  const handleZoomOut = () => {
    if (!map) return;
    map.setZoom(Math.max(3, (map.getZoom() || DEFAULT_ZOOM) - 1));
  };
  const handleRecenterMiotso = () => {
    if (!map) return;
    map.panTo(MIOTSO_CENTER);
    map.setZoom(DEFAULT_ZOOM);
  };

  const handleSwapEndpoints = () => {
    const tmpPt = originPoint;
    const tmpQuery = originQuery;
    setOriginPoint(destPoint);
    setOriginQuery(destQuery);
    setDestPoint(tmpPt);
    setDestQuery(tmpQuery);
  };

  const activeRoute = computedRoutes[selectedRouteIndex] || computedRoutes[0] || null;

  // Theme surface helpers
  const panelSurface = isDark
    ? 'bg-[#111827]/95 text-slate-100 border-slate-700/80 shadow-[0_8px_28px_rgba(0,0,0,0.55)]'
    : 'bg-white/98 text-slate-900 border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.16)]';
  const railSurface = isDark
    ? 'bg-[#0f172a] border-slate-800 text-slate-300'
    : 'bg-white border-slate-200 text-slate-700';
  const chipSurface = isDark
    ? 'bg-[#1e293b]/95 text-slate-100 border-slate-700 hover:bg-slate-800 shadow-lg'
    : 'bg-white/95 text-slate-800 border-slate-200/80 hover:bg-slate-50 shadow-[0_2px_8px_rgba(0,0,0,0.14)]';

  return (
    <div className="fixed inset-0 z-20 flex flex-col sm:flex-row overflow-hidden font-sans select-none">
      {/* ====================================================================
          1. SLIM LEFT GOOGLE MAPS RAIL (Desktop)
      ==================================================================== */}
      <aside
        aria-label="Map navigation rail"
        className={`hidden sm:flex flex-col justify-between items-center w-[72px] shrink-0 h-full border-r z-30 py-3 ${railSurface}`}
      >
        <div className="flex flex-col items-center gap-4 w-full">
          {/* Menu / Toggle Panel */}
          <button
            type="button"
            onClick={() => setIsPanelOpen((prev) => !prev)}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
              isDark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
            }`}
            title="Toggle Search & Navigation Panel"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Saved Places */}
          <button
            type="button"
            onClick={() => {
              setSidebarTab('saved');
              setIsPanelOpen(true);
            }}
            className={`flex flex-col items-center gap-1 w-full py-1.5 transition-colors relative ${
              sidebarTab === 'saved' && isPanelOpen
                ? 'text-[#1a73e8] font-semibold'
                : isDark
                  ? 'text-slate-400 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <div
              className={`w-9 h-7 rounded-full flex items-center justify-center ${
                sidebarTab === 'saved' && isPanelOpen
                  ? isDark
                    ? 'bg-blue-500/20'
                    : 'bg-blue-50'
                  : ''
              }`}
            >
              <Bookmark className="w-[18px] h-[18px]" />
            </div>
            <span className="text-[11px] leading-tight">Saved</span>
            {savedPlaces.length > 0 && (
              <span className="absolute top-0.5 right-3.5 min-w-[16px] h-4 px-1 rounded-full bg-[#CE1126] text-white text-[9px] font-bold flex items-center justify-center">
                {savedPlaces.length}
              </span>
            )}
          </button>

          {/* Recents */}
          <button
            type="button"
            onClick={() => {
              setSidebarTab('recents');
              setIsPanelOpen(true);
            }}
            className={`flex flex-col items-center gap-1 w-full py-1.5 transition-colors ${
              sidebarTab === 'recents' && isPanelOpen
                ? 'text-[#1a73e8] font-semibold'
                : isDark
                  ? 'text-slate-400 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <div
              className={`w-9 h-7 rounded-full flex items-center justify-center ${
                sidebarTab === 'recents' && isPanelOpen
                  ? isDark
                    ? 'bg-blue-500/20'
                    : 'bg-blue-50'
                  : ''
              }`}
            >
              <History className="w-[18px] h-[18px]" />
            </div>
            <span className="text-[11px] leading-tight">Recents</span>
          </button>

          {/* Miotso Area Miniature Thumbnail */}
          <button
            type="button"
            onClick={() => {
              setSidebarTab('explore');
              setIsPanelOpen(true);
              handleRecenterMiotso();
            }}
            className="flex flex-col items-center gap-1 w-full py-1 group"
            title="Center on Central University Miotso"
          >
            <div
              className={`w-10 h-10 rounded-xl overflow-hidden border-2 flex items-center justify-center relative transition-transform group-hover:scale-105 ${
                sidebarTab === 'explore'
                  ? 'border-[#1a73e8]'
                  : isDark
                    ? 'border-slate-700'
                    : 'border-slate-200'
              }`}
              style={{
                background: isDark
                  ? 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)'
                  : 'linear-gradient(135deg, #dcfce7 0%, #dbeafe 55%, #fef3c7 100%)',
              }}
            >
              <MapPin className="w-4 h-4 text-[#CE1126]" />
              <span className="absolute top-0.5 right-0.5 bg-black/75 text-white text-[9px] font-bold px-1 rounded">
                CU
              </span>
            </div>
            <span
              className={`text-[11px] leading-tight ${
                sidebarTab === 'explore' ? 'text-[#1a73e8] font-semibold' : ''
              }`}
            >
              Miotso
            </span>
          </button>
        </div>

        {/* Bottom Rail Actions: Portal Back & Get App */}
        <div className="flex flex-col items-center gap-3 w-full">
          <button
            type="button"
            onClick={onBackToDashboard}
            className={`flex flex-col items-center gap-1 w-full py-1.5 transition-colors ${
              isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-[#CE1126]'
            }`}
            title="Back to Central Mall Portal"
          >
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center ${
                isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-rose-50'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
            </div>
            <span className="text-[11px] leading-tight font-medium">Portal</span>
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('open-pwa-install'))}
            className={`flex flex-col items-center gap-1 w-full py-1 transition-colors ${
              isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Install Central Mall App"
          >
            <Smartphone className="w-[18px] h-[18px]" />
            <span className="text-[11px] leading-tight">Get app</span>
          </button>
        </div>
      </aside>

      {/* ====================================================================
          2. FULL-VIEWPORT GOOGLE MAP CANVAS CONTAINER
      ==================================================================== */}
      <div className="relative flex-1 h-full w-full overflow-hidden">
        <GoogleMap
          style={{ width: '100%', height: '100%' }}
          defaultCenter={MIOTSO_CENTER}
          defaultZoom={DEFAULT_ZOOM}
          mapId="DEMO_MAP_ID"
          colorScheme={isDark ? 'DARK' : 'LIGHT'}
          mapTypeId={mapType}
          gestureHandling="greedy"
          disableDefaultUI={true}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          onClick={handleMapClick}
        >
          {/* Central University Campus Building Markers */}
          {showCampusPins &&
            CENTRAL_BUILDINGS.map((b) => {
              const pt = buildingToLocationPoint(b);
              const isSelected = selectedPlace?.id === pt.id || destPoint?.id === pt.id;
              return (
                <AdvancedMarker
                  key={b.id}
                  position={{ lat: b.lat, lng: b.lng }}
                  title={b.name}
                  zIndex={isSelected ? 40 : 5}
                  onClick={() => focusLocation(pt, true)}
                >
                  <Pin
                    background={isSelected ? '#CE1126' : b.category === 'Medical' ? '#ef4444' : '#1e3a8a'}
                    borderColor="#ffffff"
                    glyphColor="#ffffff"
                    scale={isSelected ? 1.15 : 0.85}
                  />
                </AdvancedMarker>
              );
            })}

          {/* Nearby / Category Search Result Pins */}
          {nearbyResults.map((place) => {
            const isSelected = selectedPlace?.id === place.id;
            return (
              <AdvancedMarker
                key={place.id}
                position={{ lat: place.lat, lng: place.lng }}
                title={place.name}
                zIndex={isSelected ? 50 : 20}
                onClick={() => focusLocation(place, true)}
              >
                <Pin
                  background={isSelected ? '#1a73e8' : '#ea4335'}
                  borderColor="#ffffff"
                  glyphColor="#ffffff"
                  scale={isSelected ? 1.2 : 1}
                />
              </AdvancedMarker>
            );
          })}

          {/* Selected Autocomplete Search Pin */}
          {selectedPlace &&
            !nearbyResults.some((n) => n.id === selectedPlace.id) &&
            !CENTRAL_BUILDINGS.some((b) => b.id === selectedPlace.id) && (
              <AdvancedMarker
                position={{ lat: selectedPlace.lat, lng: selectedPlace.lng }}
                title={selectedPlace.name}
                zIndex={55}
                onClick={() => setInfoWindowTarget(selectedPlace)}
              >
                <Pin background="#ea4335" borderColor="#ffffff" glyphColor="#ffffff" scale={1.15} />
              </AdvancedMarker>
            )}

          {/* Route Origin (A) Marker */}
          {sidebarTab === 'directions' && originPoint && (
            <AdvancedMarker
              position={{ lat: originPoint.lat, lng: originPoint.lng }}
              title={`Start: ${originPoint.name}`}
              zIndex={65}
            >
              <div className="w-7 h-7 rounded-full bg-white border-[3px] border-emerald-600 shadow-lg flex items-center justify-center text-[11px] font-extrabold text-emerald-700">
                A
              </div>
            </AdvancedMarker>
          )}

          {/* Route Destination (B) Marker */}
          {sidebarTab === 'directions' && destPoint && (
            <AdvancedMarker
              position={{ lat: destPoint.lat, lng: destPoint.lng }}
              title={`Destination: ${destPoint.name}`}
              zIndex={70}
            >
              <Pin
                background="#ea4335"
                borderColor="#ffffff"
                glyphColor="#ffffff"
                glyphText="B"
                scale={1.2}
              />
            </AdvancedMarker>
          )}

          {/* Live User GPS Blue Dot */}
          {userGpsPos && (
            <AdvancedMarker position={userGpsPos} title="Your GPS Location" zIndex={75}>
              <div className="relative flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-[#1a73e8]/25 animate-ping absolute" />
                <div className="w-4 h-4 rounded-full bg-[#1a73e8] border-2 border-white shadow-md relative" />
              </div>
            </AdvancedMarker>
          )}

          {/* Animated Live Route Navigation Arrow */}
          {trackerPos && isLiveNavigating && (
            <AdvancedMarker position={trackerPos} title="Live Route Progress" zIndex={90}>
              <div className="w-9 h-9 rounded-full bg-[#1a73e8] border-[3px] border-white shadow-xl flex items-center justify-center text-white">
                <Navigation className="w-4 h-4 fill-white" />
              </div>
            </AdvancedMarker>
          )}

          {/* Interactive Place InfoWindow */}
          {infoWindowTarget && (
            <InfoWindow
              position={{ lat: infoWindowTarget.lat, lng: infoWindowTarget.lng }}
              onCloseClick={() => setInfoWindowTarget(null)}
              pixelOffset={[0, -34]}
            >
              <div className="max-w-[230px] p-0.5 text-slate-900">
                <div className="font-bold text-sm leading-snug mb-1">{infoWindowTarget.name}</div>
                <div className="text-xs text-slate-600 mb-2 line-clamp-2">
                  {infoWindowTarget.address}
                </div>
                {typeof infoWindowTarget.rating === 'number' && (
                  <div className="flex items-center gap-1 text-xs font-semibold text-amber-600 mb-2">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    <span>{infoWindowTarget.rating.toFixed(1)}</span>
                    {infoWindowTarget.userRatingCount && (
                      <span className="text-slate-500 font-normal">
                        ({infoWindowTarget.userRatingCount})
                      </span>
                    )}
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openDirectionsTo(infoWindowTarget, 'destination')}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>Directions</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenStreetViewAt({
                        lat: infoWindowTarget.lat,
                        lng: infoWindowTarget.lng,
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-medium"
                    title="Open Street View"
                  >
                    360°
                  </button>
                </div>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>

        {/* ====================================================================
            3. MAP CLICK PICKER BANNER (When choosing Origin or Destination on map)
        ==================================================================== */}
        {mapPickMode && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-xl bg-[#1a73e8] text-white shadow-xl flex items-center gap-3 text-xs sm:text-sm font-semibold">
            <MousePointerClick className="w-4 h-4 shrink-0" />
            <span>
              Click anywhere on the map to set{' '}
              {mapPickMode === 'origin' ? 'Starting Point (A)' : 'Destination (B)'}
            </span>
            <button
              type="button"
              onClick={() => setMapPickMode(null)}
              className="px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 text-xs"
            >
              Cancel
            </button>
          </div>
        )}

        {/* ====================================================================
            4. TOP-LEFT FLOATING SEARCH, DIRECTIONS & THIS AREA STACK
        ==================================================================== */}
        <div className="absolute top-3 left-3 sm:left-4 z-30 w-[calc(100vw-24px)] sm:w-[376px] flex flex-col gap-2.5 pointer-events-none">
          {/* Top-Left Main Search / Directions Card */}
          <div className={`pointer-events-auto rounded-2xl border overflow-hidden transition-all ${panelSurface}`}>
            {sidebarTab !== 'directions' ? (
              <>
                {/* Search Input Row (Matches Google Maps Search Box + Blue Diamond Directions Icon) */}
                <div className="flex items-center px-3.5 py-2.5 gap-2">
                  {/* Mobile back button */}
                  <button
                    type="button"
                    onClick={onBackToDashboard}
                    className={`sm:hidden p-1.5 rounded-full ${
                      isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                    }`}
                    title="Back to Portal"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <input
                    type="text"
                    value={searchText}
                    onFocus={() => {
                      setIsSearchFocused(true);
                      setIsPanelOpen(true);
                    }}
                    onChange={(e) => {
                      setSearchText(e.target.value);
                      setIsSearchFocused(true);
                      setIsPanelOpen(true);
                    }}
                    placeholder="Search Google Maps"
                    className={`flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400 ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}
                  />

                  {searchText && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchText('');
                        setSearchSuggestions([]);
                        setSelectedPlace(null);
                      }}
                      className={`p-1.5 rounded-full transition-colors ${
                        isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                      }`}
                      title="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (matchingCampusBuildings.length > 0) {
                        focusLocation(matchingCampusBuildings[0], true);
                      } else if (searchSuggestions[0]) {
                        handleSelectSearchSuggestion(searchSuggestions[0]);
                      }
                    }}
                    className={`p-1.5 rounded-full transition-colors ${
                      isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                    }`}
                    title="Search"
                  >
                    <Search className="w-4 h-4" />
                  </button>

                  <div className={`w-px h-6 ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />

                  {/* Blue Directions Diamond Icon Button */}
                  <button
                    type="button"
                    onClick={() => openDirectionsTo(selectedPlace || undefined, 'destination')}
                    className="w-8 h-8 rounded-lg bg-[#1a73e8] hover:bg-[#1557b0] text-white flex items-center justify-center shadow-sm transition-colors shrink-0"
                    title="Directions (Navigate from one place to another)"
                  >
                    <Navigation className="w-4 h-4 fill-white" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPanelOpen((prev) => !prev)}
                    className={`p-1 rounded-full ${
                      isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                    }`}
                    title={isPanelOpen ? 'Collapse panel' : 'Expand panel'}
                  >
                    {isPanelOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Expandable Panel Content */}
                {isPanelOpen && (
                  <div
                    className={`border-t max-h-[58vh] overflow-y-auto ${
                      isDark ? 'border-slate-800' : 'border-slate-100'
                    }`}
                  >
                    {/* Live Autocomplete Suggestions & Campus Matches */}
                    {searchText.trim().length >= 2 &&
                    isSearchFocused &&
                    (matchingCampusBuildings.length > 0 ||
                      searchSuggestions.length > 0 ||
                      isSearchingAutocomplete) ? (
                      <div className="py-1.5">
                        {matchingCampusBuildings.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              setSearchText(b.name);
                              setIsSearchFocused(false);
                              focusLocation(b, true);
                            }}
                            className={`w-full px-4 py-2.5 flex items-start gap-3 text-left transition-colors ${
                              isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="w-7 h-7 rounded-full bg-rose-500/15 text-[#CE1126] flex items-center justify-center shrink-0 mt-0.5">
                              <GraduationCap className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold truncate">{b.name}</div>
                              <div className="text-xs text-slate-400 truncate">{b.address}</div>
                            </div>
                          </button>
                        ))}

                        {searchSuggestions.map((s, idx) => (
                          <button
                            key={`${s.placePrediction?.placeId || idx}`}
                            type="button"
                            onClick={() => handleSelectSearchSuggestion(s)}
                            className={`w-full px-4 py-2.5 flex items-start gap-3 text-left transition-colors ${
                              isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              <MapPin className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium truncate">
                                {s.placePrediction?.mainText?.text || s.placePrediction?.text.text}
                              </div>
                              {s.placePrediction?.secondaryText?.text && (
                                <div className="text-xs text-slate-400 truncate">
                                  {s.placePrediction.secondaryText.text}
                                </div>
                              )}
                            </div>
                          </button>
                        ))}

                        {isSearchingAutocomplete && (
                          <div className="px-4 py-2 text-xs text-slate-400">Searching Google Places...</div>
                        )}
                      </div>
                    ) : selectedPlace ? (
                      /* Selected Place / Building Detail View */
                      <div className="pb-3">
                        {selectedPlace.photoUrl && (
                          <div className="relative h-36 w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                            <img
                              src={selectedPlace.photoUrl}
                              alt={selectedPlace.name}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => setSelectedPlace(null)}
                              className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
                              title="Close details"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                        <div className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h2 className="text-base font-bold leading-snug">{selectedPlace.name}</h2>
                              <p className="text-xs text-slate-400 mt-0.5">
                                {selectedPlace.category || 'Location'}
                              </p>
                            </div>
                            {!selectedPlace.photoUrl && (
                              <button
                                type="button"
                                onClick={() => setSelectedPlace(null)}
                                className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {typeof selectedPlace.rating === 'number' && (
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="font-bold">{selectedPlace.rating.toFixed(1)}</span>
                              <div className="flex items-center">
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`w-3.5 h-3.5 ${
                                      i < Math.round(selectedPlace.rating || 0)
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-slate-300 dark:text-slate-600'
                                    }`}
                                  />
                                ))}
                              </div>
                              {selectedPlace.userRatingCount && (
                                <span className="text-slate-400">
                                  ({selectedPlace.userRatingCount.toLocaleString()})
                                </span>
                              )}
                            </div>
                          )}

                          {/* Primary Action Buttons Row */}
                          <div className="grid grid-cols-4 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => openDirectionsTo(selectedPlace, 'destination')}
                              className="flex flex-col items-center gap-1 py-2 px-1 rounded-xl bg-[#1a73e8] hover:bg-[#1557b0] text-white text-[11px] font-semibold transition-colors"
                            >
                              <Navigation className="w-4 h-4 fill-white" />
                              <span>Directions</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openDirectionsTo(selectedPlace, 'origin')}
                              className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-medium transition-colors ${
                                isDark
                                  ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              <MapPin className="w-4 h-4 text-emerald-500" />
                              <span>Start here</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleSavePlace(selectedPlace)}
                              className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-medium transition-colors ${
                                isPlaceSaved(selectedPlace.id)
                                  ? 'border-[#1a73e8] bg-blue-500/10 text-[#1a73e8]'
                                  : isDark
                                    ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              <Bookmark
                                className={`w-4 h-4 ${
                                  isPlaceSaved(selectedPlace.id) ? 'fill-current' : ''
                                }`}
                              />
                              <span>{isPlaceSaved(selectedPlace.id) ? 'Saved' : 'Save'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleOpenStreetViewAt({
                                  lat: selectedPlace.lat,
                                  lng: selectedPlace.lng,
                                })
                              }
                              className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-medium transition-colors ${
                                isDark
                                  ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              <PersonStanding className="w-4 h-4 text-amber-500" />
                              <span>Street</span>
                            </button>
                          </div>

                          <div
                            className={`space-y-2 pt-2 border-t text-xs ${
                              isDark ? 'border-slate-800 text-slate-300' : 'border-slate-100 text-slate-600'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <MapPin className="w-4 h-4 text-[#1a73e8] shrink-0 mt-0.5" />
                              <span>{selectedPlace.address}</span>
                            </div>
                            {selectedPlace.openingHoursText && selectedPlace.openingHoursText[0] && (
                              <div className="flex items-start gap-2.5">
                                <Clock className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                <span>{selectedPlace.openingHoursText[0]}</span>
                              </div>
                            )}
                            {selectedPlace.phone && (
                              <div className="flex items-start gap-2.5">
                                <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                                <span>{selectedPlace.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : activeCategoryChip && (nearbyResults.length > 0 || isLoadingNearby) ? (
                      /* Category Nearby Results Drawer */
                      <div className="py-2">
                        <div className="px-4 py-1.5 flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#1a73e8]">
                            {CATEGORY_CHIPS.find((c) => c.id === activeCategoryChip)?.label} nearby
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategoryChip(null);
                              setNearbyResults([]);
                            }}
                            className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            Clear
                          </button>
                        </div>

                        {isLoadingNearby ? (
                          <div className="px-4 py-6 text-center text-xs text-slate-400">
                            Finding places nearby...
                          </div>
                        ) : (
                          nearbyResults.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => focusLocation(item, true)}
                              className={`w-full px-4 py-2.5 flex items-start justify-between gap-3 text-left border-t transition-colors ${
                                isDark
                                  ? 'border-slate-800/80 hover:bg-slate-800/70'
                                  : 'border-slate-100 hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold truncate">{item.name}</div>
                                <div className="text-xs text-slate-400 truncate mt-0.5">
                                  {item.address}
                                </div>
                                {typeof item.rating === 'number' && (
                                  <div className="flex items-center gap-1 text-xs mt-1 text-amber-500 font-semibold">
                                    <Star className="w-3 h-3 fill-amber-400" />
                                    <span>{item.rating.toFixed(1)}</span>
                                    {item.userRatingCount && (
                                      <span className="text-slate-400 font-normal">
                                        ({item.userRatingCount})
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                              {item.photoUrl && (
                                <img
                                  src={item.photoUrl}
                                  alt={item.name}
                                  className="w-14 h-14 rounded-lg object-cover shrink-0"
                                />
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    ) : sidebarTab === 'saved' ? (
                      /* Saved Places List */
                      <div className="py-2">
                        <div className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                          Saved Places ({savedPlaces.length})
                        </div>
                        {savedPlaces.length === 0 ? (
                          <div className="px-4 py-6 text-center text-xs text-slate-400">
                            No saved places yet. Search any building or place and click Save.
                          </div>
                        ) : (
                          savedPlaces.map((item) => (
                            <div
                              key={item.id}
                              className={`px-4 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                                isDark ? 'hover:bg-slate-800/70' : 'hover:bg-slate-50'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => focusLocation(item, true)}
                                className="flex items-center gap-3 min-w-0 flex-1 text-left"
                              >
                                <div className="w-8 h-8 rounded-full bg-blue-500/15 text-[#1a73e8] flex items-center justify-center shrink-0">
                                  <Bookmark className="w-4 h-4 fill-current" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-medium truncate">{item.name}</div>
                                  <div className="text-xs text-slate-400 truncate">{item.address}</div>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleSavePlace(item)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-rose-500"
                                title="Remove from Saved"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    ) : (
                      /* Default Google Maps Home Idle Card (Work/Campus + Recents) */
                      <div>
                        {/* Campus / Work Shortcut Row */}
                        <button
                          type="button"
                          onClick={() => focusLocation(DEFAULT_RECENT_ITEMS[0], true)}
                          className={`w-full px-4 py-3 flex items-center justify-between transition-colors border-b ${
                            isDark
                              ? 'border-slate-800 hover:bg-slate-800/60'
                              : 'border-slate-100 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center ${
                                isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              <Briefcase className="w-4 h-4" />
                            </div>
                            <div className="text-left">
                              <div className="text-sm font-semibold">Campus (Miotso)</div>
                              <div className="text-xs text-slate-400">Central University Main</div>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-[#1a73e8]">Center</span>
                        </button>

                        {/* Recent Locations List */}
                        <div className="py-1">
                          {(showMoreRecents ? recentPlaces : recentPlaces.slice(0, 4)).map((item) => (
                            <div
                              key={item.id}
                              className={`group px-4 py-2.5 flex items-start justify-between gap-2 transition-colors ${
                                isDark ? 'hover:bg-slate-800/70' : 'hover:bg-slate-50'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => focusLocation(item, true)}
                                className="flex items-start gap-3 min-w-0 flex-1 text-left"
                              >
                                <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                                <div className="min-w-0">
                                  <div className="text-sm font-medium truncate">{item.name}</div>
                                  <div className="text-xs text-slate-400 truncate">{item.address}</div>
                                  {item.isOpenNow && (
                                    <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mt-0.5">
                                      Open 24 hours
                                    </div>
                                  )}
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRecentPlaces((prev) => prev.filter((r) => r.id !== item.id))
                                }
                                className="opacity-0 group-hover:opacity-100 p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-opacity"
                                title="Remove from history"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {recentPlaces.length > 4 && (
                          <button
                            type="button"
                            onClick={() => setShowMoreRecents((p) => !p)}
                            className={`w-full py-2.5 text-xs font-semibold text-center border-t transition-colors ${
                              isDark
                                ? 'border-slate-800 text-blue-400 hover:bg-slate-800/50'
                                : 'border-slate-100 text-[#1a73e8] hover:bg-slate-50'
                            }`}
                          >
                            {showMoreRecents ? 'Show less history' : 'More from recent history'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              /* ==============================================================
                 DIRECTIONS PLANNER MODE (Point A -> Point B Real Navigation)
              ============================================================== */
              <div className="flex flex-col max-h-[78vh]">
                {/* Header & Travel Modes */}
                <div
                  className={`px-3.5 pt-3 pb-2.5 border-b ${
                    isDark ? 'border-slate-800' : 'border-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'DRIVING', label: 'Drive', icon: Car },
                          { id: 'TWO_WHEELER', label: 'Moto', icon: Bike },
                          { id: 'TRANSIT', label: 'Transit', icon: Bus },
                          { id: 'WALKING', label: 'Walk', icon: Footprints },
                        ] as {
                          id: TravelModeKey;
                          label: string;
                          icon: React.ComponentType<{ className?: string }>;
                        }[]
                      ).map((m) => {
                        const Icon = m.icon;
                        const active = travelMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setTravelMode(m.id)}
                            title={m.label}
                            className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[#1a73e8] text-white'
                                : isDark
                                  ? 'text-slate-300 hover:bg-slate-800'
                                  : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{m.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSidebarTab('explore');
                        setIsLiveNavigating(false);
                        setMapPickMode(null);
                        clearPolylines();
                      }}
                      className={`p-1.5 rounded-full ${
                        isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                      }`}
                      title="Close Directions"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Origin & Destination Inputs with Swap */}
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col items-center gap-1 py-1">
                      <div className="w-3 h-3 rounded-full border-2 border-emerald-500 bg-white" />
                      <div className="w-0.5 h-5 border-l border-dotted border-slate-400" />
                      <MapPin className="w-3.5 h-3.5 text-[#ea4335]" />
                    </div>

                    <div className="flex-1 space-y-2">
                      <div
                        className={`flex items-center rounded-lg border px-2.5 py-1.5 gap-1.5 ${
                          activeRouteField === 'origin'
                            ? 'border-[#1a73e8]'
                            : isDark
                              ? 'border-slate-700 bg-slate-900/60'
                              : 'border-slate-300 bg-slate-50/70'
                        }`}
                      >
                        <input
                          type="text"
                          value={originQuery}
                          onFocus={() => setActiveRouteField('origin')}
                          onChange={(e) => {
                            setOriginQuery(e.target.value);
                            setActiveRouteField('origin');
                          }}
                          placeholder="Choose starting point..."
                          className="flex-1 bg-transparent text-xs sm:text-sm outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => locateUserGps(true)}
                          className="p-1 text-[#1a73e8] hover:bg-blue-500/10 rounded"
                          title="Use my GPS location"
                        >
                          <LocateFixed className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMapPickMode('origin')}
                          className="p-1 text-slate-400 hover:text-[#1a73e8] rounded"
                          title="Pick starting point on map"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div
                        className={`flex items-center rounded-lg border px-2.5 py-1.5 gap-1.5 ${
                          activeRouteField === 'destination'
                            ? 'border-[#1a73e8]'
                            : isDark
                              ? 'border-slate-700 bg-slate-900/60'
                              : 'border-slate-300 bg-slate-50/70'
                        }`}
                      >
                        <input
                          type="text"
                          value={destQuery}
                          onFocus={() => setActiveRouteField('destination')}
                          onChange={(e) => {
                            setDestQuery(e.target.value);
                            setActiveRouteField('destination');
                          }}
                          placeholder="Choose destination..."
                          className="flex-1 bg-transparent text-xs sm:text-sm outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setMapPickMode('destination')}
                          className="p-1 text-slate-400 hover:text-[#ea4335] rounded"
                          title="Pick destination on map"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSwapEndpoints}
                      className={`p-2 rounded-full transition-colors ${
                        isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                      }`}
                      title="Swap starting point and destination"
                    >
                      <ArrowUpDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Route Body: Autocomplete Picker OR Computed Route Summary + Turn-by-Turn Steps */}
                <div className="overflow-y-auto flex-1">
                  {activeRouteField && (
                    <div className="py-1.5 border-b border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          if (activeRouteField === 'origin') locateUserGps(true);
                          setActiveRouteField(null);
                        }}
                        className={`w-full px-4 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-[#1a73e8] ${
                          isDark ? 'hover:bg-slate-800/70' : 'hover:bg-blue-50/60'
                        }`}
                      >
                        <LocateFixed className="w-4 h-4" />
                        <span>Use My Current GPS Location</span>
                      </button>

                      {routeSuggestions.map((s, idx) => (
                        <button
                          key={`rs-${idx}`}
                          type="button"
                          onClick={() => handleSelectRouteSuggestion(s)}
                          className={`w-full px-4 py-2 flex items-start gap-2.5 text-left ${
                            isDark ? 'hover:bg-slate-800/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {s.placePrediction?.mainText?.text || s.placePrediction?.text.text}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {s.placePrediction?.secondaryText?.text}
                            </div>
                          </div>
                        </button>
                      ))}

                      <div className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Campus Landmarks
                      </div>
                      {matchingRouteCampusBuildings.map((b) => (
                        <button
                          key={`rcb-${b.id}`}
                          type="button"
                          onClick={() => {
                            if (activeRouteField === 'origin') {
                              setOriginPoint(b);
                              setOriginQuery(b.name);
                            } else {
                              setDestPoint(b);
                              setDestQuery(b.name);
                            }
                            setRouteSuggestions([]);
                            setActiveRouteField(null);
                          }}
                          className={`w-full px-4 py-2 flex items-center gap-2.5 text-left ${
                            isDark ? 'hover:bg-slate-800/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <GraduationCap className="w-3.5 h-3.5 text-[#CE1126] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">{b.name}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {isComputingRoute && (
                    <div className="p-6 text-center text-xs text-slate-400">
                      Computing real road directions via Google Routes API...
                    </div>
                  )}

                  {routeError && !isComputingRoute && (
                    <div className="m-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
                      {routeError}
                    </div>
                  )}

                  {!isComputingRoute && computedRoutes.length > 0 && activeRoute && (
                    <div className="p-3.5 space-y-3">
                      {/* Alternative Routes Selector */}
                      <div className="space-y-2">
                        {computedRoutes.map((rt, idx) => {
                          const isCurrent = idx === selectedRouteIndex;
                          return (
                            <button
                              key={`rt-${idx}`}
                              type="button"
                              onClick={() => setSelectedRouteIndex(idx)}
                              className={`w-full p-3 rounded-xl border text-left transition-all ${
                                isCurrent
                                  ? isDark
                                    ? 'border-[#4285f4] bg-blue-500/15'
                                    : 'border-[#1a73e8] bg-blue-50/70'
                                  : isDark
                                    ? 'border-slate-800 hover:bg-slate-800/60'
                                    : 'border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-[#1a73e8]">
                                  {rt.durationText}
                                </span>
                                <span className="text-xs font-semibold text-slate-400">
                                  {rt.distanceText}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5 truncate">
                                {rt.summary}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Start / Pause Live Navigation Simulation */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsLiveNavigating((prev) => !prev)}
                          className="flex-1 py-2 px-3 rounded-xl bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          {isLiveNavigating ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Pause Navigation ({navProgress}%)</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-white" />
                              <span>Preview Route Navigation</span>
                            </>
                          )}
                        </button>
                        {trackerPos && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsLiveNavigating(false);
                              setNavProgress(0);
                              setTrackerPos(null);
                            }}
                            className={`p-2 rounded-xl border ${
                              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'
                            }`}
                            title="Reset navigation preview"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Turn-by-Turn Maneuver Steps */}
                      <div className="space-y-1 pt-1">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 pb-1">
                          Turn-by-Turn Steps ({activeRoute.steps.length})
                        </div>
                        {activeRoute.steps.map((st, sIdx) => (
                          <button
                            key={`step-${sIdx}`}
                            type="button"
                            onClick={() => {
                              setNavStepIndex(sIdx);
                              if (map && st.startLatLng) {
                                map.panTo(st.startLatLng);
                                map.setZoom(18);
                              }
                            }}
                            className={`w-full px-2.5 py-2 rounded-xl flex items-start gap-2.5 text-left transition-colors ${
                              navStepIndex === sIdx && isLiveNavigating
                                ? 'bg-blue-500/15 border border-blue-500/40'
                                : isDark
                                  ? 'hover:bg-slate-800/70'
                                  : 'hover:bg-slate-50'
                            }`}
                          >
                            <span className="w-5 h-5 rounded-full bg-[#1a73e8]/15 text-[#1a73e8] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                              {sIdx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs leading-snug font-medium">
                                {st.instruction}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {st.distanceText} • {st.durationText}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Category Filter Chips (below search card on <md) */}
          {sidebarTab !== 'directions' && (
            <div className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 pointer-events-auto">
              {CATEGORY_CHIPS.map((chip) => {
                const Icon = chip.icon;
                const active = activeCategoryChip === chip.id;
                return (
                  <button
                    key={`m-${chip.id}`}
                    type="button"
                    onClick={() => handleSelectCategoryChip(chip)}
                    className={`shrink-0 px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1 whitespace-nowrap ${
                      active
                        ? 'bg-[#1a73e8] border-[#1a73e8] text-white shadow-md'
                        : chipSurface
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* "This area" Card below Search (Matching Screenshot) */}
          {sidebarTab !== 'directions' && isPanelOpen && !selectedPlace && !activeCategoryChip && (
            <div className={`pointer-events-auto rounded-2xl border p-3.5 ${panelSurface}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold">This area</span>
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span>{areaTempC}°</span>
                  <Sun className="w-4 h-4 text-amber-400 fill-amber-400" />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTrafficLayer((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl transition-colors ${
                  isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 text-left">
                  <div className="w-7 h-7 rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                    <Car className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {showTrafficLayer
                        ? 'Live Google Traffic Active'
                        : 'Traffic conditions in this area'}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {showTrafficLayer
                        ? 'Tap to hide live road traffic overlay'
                        : 'Tap to inspect Accra-Aflao Rd traffic'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          )}
        </div>

        {/* ====================================================================
            5. TOP CATEGORY FILTER CHIPS ROW (Restaurants, Hotels, Museums, ...)
        ==================================================================== */}
        <div className="hidden md:flex items-center gap-2 absolute top-3.5 left-[406px] right-44 z-30 overflow-x-auto no-scrollbar py-0.5 pointer-events-auto">
          {CATEGORY_CHIPS.map((chip) => {
            const Icon = chip.icon;
            const active = activeCategoryChip === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleSelectCategoryChip(chip)}
                className={`shrink-0 px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#1a73e8] border-[#1a73e8] text-white shadow-md'
                    : chipSurface
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>

        {/* ====================================================================
            6. TOP-RIGHT UTILITY BAR (ThemeToggle + Back to Mall + User Avatar)
        ==================================================================== */}
        <div className="absolute top-3 right-3 z-30 flex items-center gap-2 pointer-events-auto">
          <div
            className={`rounded-full border px-1.5 py-1 flex items-center gap-1.5 ${chipSurface}`}
          >
            <ThemeToggle />
            <button
              type="button"
              onClick={onBackToDashboard}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#CE1126] hover:bg-[#b00e20] text-white text-xs font-bold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Mall Portal</span>
            </button>
            <div
              className="w-7 h-7 rounded-full bg-gradient-to-br from-[#CE1126] to-slate-800 text-white text-xs font-bold flex items-center justify-center"
              title={user?.name || 'Central Mall User'}
            >
              {(user?.name || 'CM').slice(0, 2).toUpperCase()}
            </div>
          </div>
        </div>

        {/* ====================================================================
            7. ACTIVE LIVE NAVIGATION BANNER (Top Center when simulating)
        ==================================================================== */}
        {isLiveNavigating && activeRoute && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-2xl bg-[#0f5338] text-white shadow-2xl border border-emerald-400/40 flex items-center gap-3 max-w-[90vw]">
            <Navigation className="w-5 h-5 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">
                {activeRoute.steps[navStepIndex]?.instruction || 'Follow highlighted route'}
              </div>
              <div className="text-[11px] text-emerald-200">
                {activeRoute.distanceText} • {activeRoute.durationText} • {navProgress}%
              </div>
            </div>
          </div>
        )}

        {/* Temporary GPS Toast */}
        {gpsStatusMsg && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-slate-900/90 text-white text-xs font-semibold shadow-lg">
            {gpsStatusMsg}
          </div>
        )}

        {/* ====================================================================
            8. BOTTOM-LEFT LAYERS THUMBNAIL BUTTON & LAYER SWITCHER POPOVER
        ==================================================================== */}
        <div className="absolute bottom-5 left-3.5 z-30 pointer-events-auto">
          {showLayersPopover && (
            <div className={`mb-2.5 p-3 rounded-2xl border w-64 space-y-3 ${panelSurface}`}>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Map Type
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'roadmap', label: 'Default' },
                      { id: 'satellite', label: 'Satellite' },
                      { id: 'hybrid', label: 'Hybrid' },
                      { id: 'terrain', label: 'Terrain' },
                    ] as { id: MapLayerType; label: string }[]
                  ).map((layer) => (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setMapType(layer.id)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold border flex items-center justify-between transition-colors ${
                        mapType === layer.id
                          ? 'border-[#1a73e8] bg-blue-500/15 text-[#1a73e8]'
                          : isDark
                            ? 'border-slate-700 hover:bg-slate-800'
                            : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>{layer.label}</span>
                      {mapType === layer.id && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Map Details
                </div>
                <button
                  type="button"
                  onClick={() => setShowTrafficLayer((p) => !p)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between ${
                    isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-50'
                  }`}
                >
                  <span>Live Traffic Overlay</span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      showTrafficLayer
                        ? 'bg-[#1a73e8] border-[#1a73e8] text-white'
                        : 'border-slate-400'
                    }`}
                  >
                    {showTrafficLayer && <Check className="w-3 h-3" />}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCampusPins((p) => !p)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between ${
                    isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-50'
                  }`}
                >
                  <span>Campus Buildings</span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      showCampusPins
                        ? 'bg-[#1a73e8] border-[#1a73e8] text-white'
                        : 'border-slate-400'
                    }`}
                  >
                    {showCampusPins && <Check className="w-3 h-3" />}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Square Layers Thumbnail Switcher */}
          <button
            type="button"
            onClick={() => setShowLayersPopover((p) => !p)}
            className={`relative w-[68px] h-[68px] rounded-2xl border-2 overflow-hidden shadow-[0_4px_14px_rgba(0,0,0,0.3)] group transition-transform hover:scale-105 ${
              showLayersPopover ? 'border-[#1a73e8]' : 'border-white dark:border-slate-700'
            }`}
            title="Switch Map Layers (Default, Satellite, Hybrid, Terrain, Traffic)"
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  mapType === 'satellite' || mapType === 'hybrid'
                    ? 'linear-gradient(135deg, #dcfce7 0%, #bfdbfe 50%, #f1f5f9 100%)'
                    : 'radial-gradient(circle at 30% 30%, #3f6212 0%, #1e293b 65%, #0f172a 100%)',
              }}
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-1.5 py-1 flex items-center justify-center gap-1 text-white text-[11px] font-bold">
              <Layers className="w-3 h-3" />
              <span>Layers</span>
            </div>
          </button>
        </div>

        {/* ====================================================================
            9. BOTTOM-RIGHT ZOOM, GPS RECENTER & STREET VIEW CONTROLS
        ==================================================================== */}
        <div className="absolute bottom-5 right-3.5 z-30 flex flex-col items-end gap-2 pointer-events-auto">
          {/* GPS Recenter */}
          <button
            type="button"
            onClick={() => locateUserGps(false)}
            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${chipSurface}`}
            title="Locate Me (GPS)"
          >
            <LocateFixed className="w-4 h-4 text-[#1a73e8]" />
          </button>

          {/* Zoom + / - */}
          <div className={`flex flex-col rounded-lg border overflow-hidden ${chipSurface}`}>
            <button
              type="button"
              onClick={handleZoomIn}
              className="w-9 h-9 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
              title="Zoom in"
            >
              <Plus className="w-4 h-4" />
            </button>
            <div className={`h-px ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />
            <button
              type="button"
              onClick={handleZoomOut}
              className="w-9 h-9 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
              title="Zoom out"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>

          {/* Pegman Street View Strip */}
          <button
            type="button"
            onClick={() => handleOpenStreetViewAt()}
            className={`px-2.5 py-2 rounded-xl border flex items-center gap-2 transition-transform hover:scale-105 ${chipSurface}`}
            title="Open Google Street View 360°"
          >
            <PersonStanding className="w-5 h-5 text-amber-500" />
            <span className="text-xs font-bold hidden sm:inline">Street View</span>
          </button>
        </div>
      </div>

      {/* ====================================================================
          10. GOOGLE STREET VIEW 360° PANORAMA MODAL
      ==================================================================== */}
      {streetViewOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="relative w-full max-w-4xl h-[75vh] rounded-2xl overflow-hidden bg-slate-950 border border-slate-700 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white border-b border-slate-800">
              <div className="flex items-center gap-2 text-sm font-bold">
                <PersonStanding className="w-4 h-4 text-amber-400" />
                <span>Google Street View 360°</span>
              </div>
              <button
                type="button"
                onClick={() => setStreetViewOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative flex-1 w-full h-full">
              <div ref={streetViewDivRef} className="w-full h-full" />
              {streetViewError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950/95 text-slate-200 gap-3">
                  <Compass className="w-10 h-10 text-amber-400" />
                  <p className="text-sm max-w-md">{streetViewError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setStreetViewTarget({ lat: 5.7635, lng: 0.0507 });
                      setStreetViewError(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-bold"
                  >
                    Snap to Accra - Aflao Rd Entrance
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const GPSView: React.FC<GPSViewProps> = ({
  onBackToDashboard,
  initialSearchQuery = '',
  user,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const envKey =
    metaEnv?.VITE_GOOGLE_MAPS_API_KEY ||
    metaEnv?.GOOGLE_MAPS_API_KEY ||
    '';

  const [apiKey, setApiKey] = useState<string>(envKey.trim());
  const [isCheckingConfig, setIsCheckingConfig] = useState<boolean>(!envKey.trim());

  useEffect(() => {
    if (envKey.trim()) {
      setIsCheckingConfig(false);
      return;
    }
    fetch('/api/maps/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.apiKey) {
          setApiKey(String(data.apiKey).trim());
        }
      })
      .catch(() => {})
      .finally(() => setIsCheckingConfig(false));
  }, [envKey]);

  if (isCheckingConfig) {
    return (
      <div
        className={`fixed inset-0 z-20 flex items-center justify-center ${
          isDark ? 'bg-[#090D16] text-slate-200' : 'bg-slate-50 text-slate-800'
        }`}
      >
        <div className="flex flex-col items-center gap-3 text-sm font-medium">
          <div className="w-9 h-9 rounded-full border-2 border-[#1a73e8] border-t-transparent animate-spin" />
          <span>Initializing Google Maps Navigation...</span>
        </div>
      </div>
    );
  }

  if (!apiKey) {
    return (
      <div
        className={`fixed inset-0 z-20 flex items-center justify-center p-6 ${
          isDark ? 'bg-[#090D16] text-slate-200' : 'bg-slate-50 text-slate-800'
        }`}
      >
        <div
          className={`max-w-md w-full rounded-2xl border p-6 text-center space-y-4 ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-lg'
          }`}
        >
          <MapPin className="w-10 h-10 text-[#CE1126] mx-auto" />
          <h2 className="text-lg font-bold">Google Maps API Key Required</h2>
          <p className="text-xs text-slate-400">
            Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> or{' '}
            <code className="font-mono">GOOGLE_MAPS_API_KEY</code> in the environment and restart the
            app server to load interactive maps and point-to-point navigation.
          </p>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="px-4 py-2.5 rounded-xl bg-[#CE1126] text-white text-xs font-bold"
          >
            Back to Central Mall
          </button>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={['places', 'routes', 'geometry', 'marker', 'streetView']}
      language="en"
      region="GH"
    >
      <InnerMapsExperience
        isDark={isDark}
        user={user}
        initialSearchQuery={initialSearchQuery}
        onBackToDashboard={onBackToDashboard}
      />
    </APIProvider>
  );
};
