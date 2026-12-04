import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import {
  ActiveFilters,
  AlbumMetadata,
  AlbumRank,
  ArtistCreditsData,
  ArtistRank,
  Credit,
  FilterOptions,
  getAlbumMetadata,
  getAlbums,
  getAlbumsStreamingHistory,
  getAlbumsStreamsByMonth,
  getArtistCredits,
  getArtists,
  getArtistsStreamingHistory,
  getArtistsStreamsByMonth,
  getArtistsStreamShareByMonth,
  getFilterOptions,
  getGenres,
  getGenresStreamShareByMonth,
  getInsights,
  getLabels,
  getPlaylists,
  getProducerProfile,
  getProducers,
  getRecommendationsInRange,
  getReleaseYears,
  getRollingRankings,
  getSpotifyAuthStatus,
  getTopRankings,
  getTrackCredits,
  getTracks,
  getTracksStreamingHistory,
  getTracksStreamsByMonth,
  getTrackVideos,
  InsightsResponse,
  PaginatedResponse,
  PaginationParams,
  ProducerProfile,
  RankingEntityType,
  RollingRankingEntity,
  SpotifyAuthStatus,
  StreamsByMonthResponse,
  StreamShareMonth,
  toFiltersQuery,
  Track,
  TrackRank,
  TrackVideo,
} from "./api";
import { useFilters } from "./useFilters";
import { countUniqueAsOfDates, countUniqueMonths } from "./utils";

// If a piece of a query key is an empty string, the request will not fire
const DEFAULT_QUERY_KEY = "DEFAULT";

export const PAGE_SIZE = 10;

const defaultQueryOptions = {
  staleTime: 1000 * 60 * 60,
  gcTime: 1000 * 60 * 60,
};

// --- Generic entity hook (always useInfiniteQuery) ---

export interface EntityQueryOptions {
  sort?: string;
  limit?: number;
  filters?: ActiveFilters;
}

function useEntityQuery<T>(
  key: string,
  fetcher: (params: ActiveFilters & Partial<PaginationParams>) => Promise<PaginatedResponse<T>>,
  opts?: EntityQueryOptions,
) {
  const globalFilters = useFilters();
  const filters = opts?.filters ?? globalFilters;
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  const { sort, limit } = opts ?? {};

  const result = useInfiniteQuery<PaginatedResponse<T>>({
    ...defaultQueryOptions,
    queryKey: [key, query, sort ?? "default", limit ?? "all"],
    queryFn: async ({ pageParam = 0 }) =>
      fetcher({
        ...filters,
        ...(sort ? { sort } : {}),
        ...(limit ? { limit, offset: pageParam as number } : {}),
      }),
    initialPageParam: 0,
    getNextPageParam: (_lastPage, allPages) => {
      if (!limit) return undefined;
      const total = allPages[0]?.total ?? 0;
      const loaded = allPages.reduce((n, p) => n + p.items.length, 0);
      return loaded < total ? loaded : undefined;
    },
  });

  return {
    ...result,
    items: result.data?.pages.flatMap((p) => p.items),
    total: result.data?.pages[0]?.total ?? 0,
  };
}

// --- Entity hooks ---

export const useTracks = (opts?: EntityQueryOptions) =>
  useEntityQuery("tracks", getTracks, opts);

export const useArtists = (opts?: EntityQueryOptions) =>
  useEntityQuery("artists", getArtists, opts);

export const useAlbums = (opts?: EntityQueryOptions) =>
  useEntityQuery("albums", getAlbums, opts);

export const usePlaylists = (opts?: EntityQueryOptions) =>
  useEntityQuery("playlists", getPlaylists, opts);

export const useLabels = (opts?: EntityQueryOptions) =>
  useEntityQuery("labels", getLabels, opts);

export const useGenres = (opts?: EntityQueryOptions) =>
  useEntityQuery("genres", getGenres, opts);

export const useReleaseYears = (opts?: EntityQueryOptions) =>
  useEntityQuery("release-years", getReleaseYears, opts);

export const useProducers = (opts?: EntityQueryOptions) =>
  useEntityQuery("producers", getProducers, opts);

// --- Entity counts ---

function useEntityCount(
  key: string,
  fetcher: (params: ActiveFilters) => Promise<PaginatedResponse<unknown>>,
  filters?: ActiveFilters,
) {
  const globalFilters = useFilters();
  const activeFilters = filters ?? globalFilters;
  const query = toFiltersQuery(activeFilters) || DEFAULT_QUERY_KEY;
  return useQuery({
    ...defaultQueryOptions,
    queryKey: [`${key}-count`, query],
    queryFn: async () => fetcher(activeFilters),
    select: (data) => data.total,
  });
}

export function useTracksCount(filters?: ActiveFilters) {
  return useEntityCount("tracks", getTracks, filters);
}

export function useArtistsCount(filters?: ActiveFilters) {
  return useEntityCount("artists", getArtists, filters);
}

export function useAlbumsCount(filters?: ActiveFilters) {
  return useEntityCount("albums", getAlbums, filters);
}

// --- Specialized hooks ---

export function useFilterOptions() {
  return useQuery<FilterOptions>({
    ...defaultQueryOptions,
    queryKey: ["filter-options"],
    queryFn: async () => getFilterOptions(),
  });
}

export function useSpotifyAuthStatus() {
  return useQuery<SpotifyAuthStatus>({
    queryKey: ["spotify-auth-status"],
    queryFn: async () => getSpotifyAuthStatus(),
    retry: false,
    staleTime: 0,
    gcTime: 1000 * 60,
  });
}

export function useTrackCredits(uri: string) {
  return useQuery<Credit[]>({
    ...defaultQueryOptions,
    queryKey: ["track-credits", uri],
    queryFn: async () => getTrackCredits(uri),
  });
}

export function useTopRankings(entityType: RankingEntityType, uri: string) {
  return useQuery({
    ...defaultQueryOptions,
    queryKey: ["top-rankings", entityType, uri],
    queryFn: async () => getTopRankings(entityType, uri),
  });
}

export function useRollingRankings(
  entity: RollingRankingEntity,
  startDate: string,
  endDate: string,
) {
  const globalFilters = useFilters();
  const filters = { ...globalFilters };
  delete filters.wrapped;
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  return useQuery({
    ...defaultQueryOptions,
    queryKey: ["rolling-rankings", entity, query, startDate, endDate],
    queryFn: () => getRollingRankings(entity, filters, startDate, endDate),
  });
}

export function useTrackVideos(uri: string) {
  return useQuery<TrackVideo[]>({
    ...defaultQueryOptions,
    queryKey: ["track-videos", uri],
    queryFn: async () => getTrackVideos(uri),
  });
}

export function useAlbumMetadata(albumUri: string) {
  return useQuery<AlbumMetadata>({
    ...defaultQueryOptions,
    queryKey: ["album-metadata", albumUri],
    queryFn: async () => getAlbumMetadata(albumUri),
  });
}

export function useArtistCredits(artistUri: string) {
  return useQuery<ArtistCreditsData>({
    ...defaultQueryOptions,
    queryKey: ["artist-credits", artistUri],
    queryFn: async () => getArtistCredits(artistUri),
  });
}

export function useProducerProfile(producerKey: string) {
  return useQuery<ProducerProfile>({
    ...defaultQueryOptions,
    queryKey: ["producer-profile", producerKey],
    queryFn: async () => getProducerProfile(producerKey),
  });
}

export function useRecommendationsInRange(low: number, high: number) {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;

  const result = useInfiniteQuery<PaginatedResponse<Track>>({
    ...defaultQueryOptions,
    queryKey: ["recommendations-range", query, low, high],
    queryFn: async ({ pageParam = 0 }) =>
      getRecommendationsInRange(filters, low, high, {
        limit: PAGE_SIZE,
        offset: pageParam as number,
      }),
    initialPageParam: 0,
    getNextPageParam: (_lastPage, allPages) => {
      const total = allPages[0]?.total ?? 0;
      const loaded = allPages.reduce((n, p) => n + p.items.length, 0);
      return loaded < total ? loaded : undefined;
    },
  });

  return {
    ...result,
    items: result.data?.pages.flatMap((p) => p.items) ?? [],
    total: result.data?.pages[0]?.total ?? 0,
  };
}

export function useInsights() {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  return useQuery<InsightsResponse>({
    ...defaultQueryOptions,
    queryKey: ["insights-v4", query],
    queryFn: async () => getInsights(filters),
  });
}

// --- Streaming history hooks ---

export function useTracksStreamingHistory() {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  const result = useQuery<TrackRank[]>({
    ...defaultQueryOptions,
    queryKey: ["tracks-streaming-history", query],
    queryFn: async () => getTracksStreamingHistory({ ...filters, n: 10 }),
  });
  const shouldRender = !result.data || countUniqueAsOfDates(result.data) > 4;
  return { ...result, shouldRender };
}

export function useArtistsStreamingHistory() {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  const result = useQuery<ArtistRank[]>({
    ...defaultQueryOptions,
    queryKey: ["artists-streaming-history", query],
    queryFn: async () => getArtistsStreamingHistory({ ...filters, n: 10 }),
  });
  const shouldRender = !result.data || countUniqueAsOfDates(result.data) > 4;
  return { ...result, shouldRender };
}

export function useAlbumsStreamingHistory() {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  const result = useQuery<AlbumRank[]>({
    ...defaultQueryOptions,
    queryKey: ["albums-streaming-history", query],
    queryFn: async () => getAlbumsStreamingHistory({ ...filters, n: 10 }),
  });
  const shouldRender = !result.data || countUniqueAsOfDates(result.data) > 4;
  return { ...result, shouldRender };
}

export function useTracksStreamsByMonth(n: number = 5) {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  const result = useQuery<StreamsByMonthResponse>({
    ...defaultQueryOptions,
    queryKey: ["tracks-streams-by-month", query, n],
    queryFn: async () => getTracksStreamsByMonth({ ...filters, n }),
  });
  const shouldRender = !result.data?.streams || countUniqueMonths(result.data.streams) > 3;
  return { ...result, shouldRender };
}

export function useArtistsStreamsByMonth(n: number = 5) {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  const result = useQuery<StreamsByMonthResponse>({
    ...defaultQueryOptions,
    queryKey: ["artists-streams-by-month", query, n],
    queryFn: async () => getArtistsStreamsByMonth({ ...filters, n }),
  });
  const shouldRender = !result.data?.streams || countUniqueMonths(result.data.streams) > 3;
  return { ...result, shouldRender };
}

function countShareMonths(rows: StreamShareMonth[]) {
  return new Set(rows.map((row) => row.month)).size;
}

export function useArtistsStreamShareByMonth(n: number = 10) {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  const result = useQuery<StreamShareMonth[]>({
    ...defaultQueryOptions,
    queryKey: ["artists-stream-share-by-month", query, n],
    queryFn: async () => getArtistsStreamShareByMonth({ ...filters, n }),
  });
  const shouldRender = !result.data || countShareMonths(result.data) > 3;
  return { ...result, shouldRender };
}

export function useGenresStreamShareByMonth(n: number = 10) {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  const result = useQuery<StreamShareMonth[]>({
    ...defaultQueryOptions,
    queryKey: ["genres-stream-share-by-month", query, n],
    queryFn: async () => getGenresStreamShareByMonth({ ...filters, n }),
  });
  const shouldRender = !result.data || countShareMonths(result.data) > 3;
  return { ...result, shouldRender };
}

export function useAlbumsStreamsByMonth(n: number = 5) {
  const filters = useFilters();
  const query = toFiltersQuery(filters) || DEFAULT_QUERY_KEY;
  const result = useQuery<StreamsByMonthResponse>({
    ...defaultQueryOptions,
    queryKey: ["albums-streams-by-month", query, n],
    queryFn: async () => getAlbumsStreamsByMonth({ ...filters, n }),
  });
  const shouldRender = !result.data?.streams || countUniqueMonths(result.data.streams) > 3;
  return { ...result, shouldRender };
}
