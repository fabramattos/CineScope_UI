import { API_BASE_URL } from '../config/environment';
import type {
  ApiErrorMessageResponse,
  AvailableCategoryResponse,
  ResultsResponse,
  SearchFilters,
} from '../types/api';

export class CineScopeApiError extends Error {
  public readonly status: number;
  public readonly errorCode?: string;
  public readonly timestamp?: string;

  constructor(message: string, status: number, errorCode?: string, timestamp?: string) {
    super(message);
    this.name = 'CineScopeApiError';
    this.status = status;
    this.errorCode = errorCode;
    this.timestamp = timestamp;
  }
}

async function parseErrorResponse(response: Response): Promise<CineScopeApiError> {
  try {
    const body = (await response.json()) as Partial<ApiErrorMessageResponse>;
    if (body && body.errorMessage) {
      return new CineScopeApiError(
        body.errorMessage,
        response.status,
        body.errorCode,
        body.timestamp
      );
    }
  } catch {
    // Response is not JSON
  }

  return new CineScopeApiError(
    `Erro na comunicação com a API (HTTP ${response.status}).`,
    response.status
  );
}

function buildEndpoint(path: string): string {
  return `${API_BASE_URL}${path}`;
}

export async function fetchAvailableCategories(
  signal?: AbortSignal
): Promise<AvailableCategoryResponse[]> {
  const response = await fetch(buildEndpoint('/v1/categorias'), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return (await response.json()) as AvailableCategoryResponse[];
}

export async function fetchStreamingComparison(
  filters: SearchFilters,
  signal?: AbortSignal
): Promise<ResultsResponse> {
  const params = new URLSearchParams({
    categorias: filters.categories.join(','),
    regiao: filters.region,
    tipo: filters.mediaType,
    operador: filters.operator,
    ordenacao: filters.sortBy,
  });

  if (typeof filters.yearFrom === 'number' && !Number.isNaN(filters.yearFrom)) {
    params.set('anoInicio', String(filters.yearFrom));
  }
  if (typeof filters.yearTo === 'number' && !Number.isNaN(filters.yearTo)) {
    params.set('anoFim', String(filters.yearTo));
  }

  const url = `${buildEndpoint('/v1/streamings')}?${params.toString()}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return (await response.json()) as ResultsResponse;
}
