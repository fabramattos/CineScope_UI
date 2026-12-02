export type SearchRegion = 'BR' | 'US';

export type MediaTypeParam = 'ALL' | 'MOVIE' | 'SERIES';

export type CategoryOperatorParam = 'OR' | 'AND';

export type HighlightSortParam = 'POPULARIDADE' | 'NOTA' | 'VOTOS' | 'RECENTES';

export type RankingCriterion =
  | 'volume'
  | 'rating'
  | 'balanced'
  | 'top_highlight'
  | 'cost_benefit';

export interface AvailableCategoryResponse {
  code: string;
  name: string;
  supportsMovies: boolean;
  supportsSeries: boolean;
}

export interface TitleHighlightResponse {
  id?: number | string | null;
  tmdbId?: number | string | null;
  tmdbUrl?: string | null;
  title: string;
  type: 'MOVIE' | 'SERIES' | string;
  averageRating: number | null;
  totalVotes: number | null;
  popularity: number | null;
  releaseDate?: string | null;
  posterUrl?: string | null;
}

export interface ItemResponse {
  streaming: string;
  monetizationModel: string;
  queriedCategories: string[];
  totalTitles?: number | null;
  averageTopTitlesRating?: number | null;
  referenceMonthlyPrice?: number | null;
  pricePerTitle?: number | null;
  bestRatedHighlight?: TitleHighlightResponse | null;
  highlights?: TitleHighlightResponse[];
  error?: string | null;
}

export interface ResultsResponse {
  categories: string[];
  operator?: 'OR' | 'AND' | string;
  region: SearchRegion | string;
  mediaType: 'ALL' | 'MOVIE' | 'SERIES' | string;
  sortBy?: string | null;
  yearFrom?: number | null;
  yearTo?: number | null;
  bestStreaming?: string | null;
  results: ItemResponse[];
}

export interface ApiErrorMessageResponse {
  errorCode: string;
  errorMessage: string;
  timestamp: string;
}

export interface SearchFilters {
  categories: string[];
  operator: CategoryOperatorParam;
  region: SearchRegion;
  mediaType: MediaTypeParam;
  sortBy: HighlightSortParam;
  yearFrom?: number | null;
  yearTo?: number | null;
}
