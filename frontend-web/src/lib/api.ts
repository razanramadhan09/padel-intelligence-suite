import type {
  CourtType,
  HeadToHeadResponse,
  HealthResponse,
  MatchesListResponse,
  MatchupPredictRequest,
  MatchupPredictResponse,
  PairsListResponse,
  PlayerPlaystyleResponse,
  PlayersListResponse,
  RacketRecommendRequest,
  RacketRecommendResponse,
  RallyAnalysisResponse,
} from "@/types/padel";

const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000";

export function getApiBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
  return (configured && configured.trim().length > 0
    ? configured.trim()
    : DEFAULT_API_BASE_URL
  ).replace(/\/+$/, "");
}

async function fetchJson<T>(
  path: string,
  options?: {
    method?: "GET" | "POST";
    body?: unknown;
    signal?: AbortSignal;
  },
): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const method = options?.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  let serializedBody: string | undefined;

  if (options?.body !== undefined) {
    headers["Content-Type"] = "application/json";
    serializedBody = JSON.stringify(options.body);
  }

  const response = await fetch(url, {
    method,
    headers,
    body: serializedBody,
    cache: "no-store",
    signal: options?.signal,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body?.detail) {
        detail = body.detail;
      }
    } catch {
      // Keep default HTTP status message when response body is not JSON.
    }
    throw new Error(detail);
  }

  return (await response.json()) as T;
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return fetchJson<HealthResponse>("/health", { signal });
}

export function fetchPlayers(signal?: AbortSignal): Promise<PlayersListResponse> {
  return fetchJson<PlayersListResponse>("/players?include_history=true", { signal });
}

export function fetchPairs(
  courtType?: CourtType,
  signal?: AbortSignal,
): Promise<PairsListResponse> {
  const params = new URLSearchParams();
  if (courtType) {
    params.set("court_type", courtType);
  }
  const qs = params.toString();
  return fetchJson<PairsListResponse>(`/pairs${qs ? `?${qs}` : ""}`, { signal });
}

export function fetchMatches(
  options: {
    courtType?: CourtType;
    season?: number;
    limit?: number;
    offset?: number;
  },
  signal?: AbortSignal,
): Promise<MatchesListResponse> {
  const params = new URLSearchParams();
  if (options.courtType) params.set("court_type", options.courtType);
  if (options.season) params.set("season", String(options.season));
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  if (options.offset !== undefined) params.set("offset", String(options.offset));
  const qs = params.toString();
  return fetchJson<MatchesListResponse>(`/matches${qs ? `?${qs}` : ""}`, { signal });
}

export function fetchHeadToHead(
  options: {
    teamALeftId: number;
    teamARightId: number;
    teamBLeftId: number;
    teamBRightId: number;
    courtType?: CourtType;
  },
  signal?: AbortSignal,
): Promise<HeadToHeadResponse> {
  const params = new URLSearchParams({
    team_a_left_id: String(options.teamALeftId),
    team_a_right_id: String(options.teamARightId),
    team_b_left_id: String(options.teamBLeftId),
    team_b_right_id: String(options.teamBRightId),
  });
  if (options.courtType) {
    params.set("court_type", options.courtType);
  }
  return fetchJson<HeadToHeadResponse>(`/head-to-head?${params.toString()}`, {
    signal,
  });
}

export function fetchPlayerPlaystyle(
  playerId: number,
  signal?: AbortSignal,
): Promise<PlayerPlaystyleResponse> {
  return fetchJson<PlayerPlaystyleResponse>(`/players/${playerId}/playstyle`, {
    signal,
  });
}

export function postRecommendRacket(
  payload: RacketRecommendRequest,
  signal?: AbortSignal,
): Promise<RacketRecommendResponse> {
  return fetchJson<RacketRecommendResponse>("/recommend-racket", {
    method: "POST",
    body: payload,
    signal,
  });
}

export function postPredictMatchup(
  payload: MatchupPredictRequest,
  signal?: AbortSignal,
): Promise<MatchupPredictResponse> {
  return fetchJson<MatchupPredictResponse>("/predict-matchup", {
    method: "POST",
    body: payload,
    signal,
  });
}

export async function postAnalyzeRally(
  file: File,
  signal?: AbortSignal,
): Promise<RallyAnalysisResponse> {
  const url = `${getApiBaseUrl()}/analyze-rally`;
  const formData = new FormData();
  formData.append("file", file, file.name);

  const response = await fetch(url, {
    method: "POST",
    body: formData,
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    let detail = `Rally analysis failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body?.detail) {
        detail = body.detail;
      }
    } catch {
      // Preserve HTTP status fallback if response body is non-JSON.
    }
    throw new Error(detail);
  }

  return (await response.json()) as RallyAnalysisResponse;
}
