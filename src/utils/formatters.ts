export interface PlatformTheme {
  accentColor: string;
  softBg: string;
  badgeText: string;
}

const KNOWN_PLATFORM_THEMES: Record<string, PlatformTheme> = {
  netflix: {
    accentColor: '#e50914',
    softBg: 'rgba(229, 9, 20, 0.14)',
    badgeText: 'N',
  },
  'amazon prime video': {
    accentColor: '#00a8e1',
    softBg: 'rgba(0, 168, 225, 0.14)',
    badgeText: 'P',
  },
  'disney+': {
    accentColor: '#2563eb',
    softBg: 'rgba(37, 99, 235, 0.18)',
    badgeText: 'D+',
  },
  'hbo max': {
    accentColor: '#8b5cf6',
    softBg: 'rgba(139, 92, 246, 0.16)',
    badgeText: 'HBO',
  },
  max: {
    accentColor: '#3b82f6',
    softBg: 'rgba(59, 130, 246, 0.16)',
    badgeText: 'MAX',
  },
};

const FALLBACK_PALETTE: ReadonlyArray<{ accentColor: string; softBg: string }> = [
  { accentColor: '#10b981', softBg: 'rgba(16, 185, 129, 0.14)' },
  { accentColor: '#f59e0b', softBg: 'rgba(245, 158, 11, 0.14)' },
  { accentColor: '#ec4899', softBg: 'rgba(236, 72, 153, 0.14)' },
  { accentColor: '#06b6d4', softBg: 'rgba(6, 182, 212, 0.14)' },
  { accentColor: '#a855f7', softBg: 'rgba(168, 85, 247, 0.14)' },
];

function computeInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getPlatformTheme(name: string): PlatformTheme {
  const normalized = name.trim().toLowerCase();
  const known = KNOWN_PLATFORM_THEMES[normalized];
  if (known) return known;

  const palette = FALLBACK_PALETTE[hashName(normalized) % FALLBACK_PALETTE.length];
  return {
    accentColor: palette.accentColor,
    softBg: palette.softBg,
    badgeText: computeInitials(name),
  };
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return new Intl.NumberFormat('pt-BR').format(value);
}

export function formatRating(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value) || value <= 0) {
    return 'N/A';
  }
  return value.toFixed(2).replace('.', ',');
}

export function formatCurrencyBRL(value: number | null | undefined): string | null {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return null;
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function extractYear(releaseDate?: string | null): string | null {
  if (!releaseDate) return null;
  const match = releaseDate.match(/^(\d{4})/);
  return match ? match[1] : null;
}

export function formatMediaTypeLabel(type?: string | null): string {
  if (!type) return 'Mídia';
  const normalized = type.toUpperCase();
  if (normalized === 'MOVIE') return 'Filme';
  if (normalized === 'SERIES') return 'Série';
  if (normalized === 'ALL') return 'Filmes e Séries';
  return type;
}

export function formatMonetizationLabel(model?: string | null): string | null {
  if (!model || !model.trim()) return null;
  const normalized = model.trim().toLowerCase();
  if (normalized === 'flatrate') return 'Assinatura';
  if (normalized === 'free') return 'Gratuito';
  if (normalized === 'ads') return 'Com Anúncios';
  return model;
}

export function formatOperatorLabel(operator?: string | null): string {
  const normalized = (operator || 'OR').toUpperCase();
  if (normalized === 'AND') {
    return 'E (todas juntas)';
  }
  return 'OU (qualquer uma)';
}

export function formatHighlightSortLabel(sortBy?: string | null): string {
  const normalized = (sortBy || 'POPULARIDADE').toUpperCase();
  switch (normalized) {
    case 'NOTA':
      return 'Melhores Avaliados';
    case 'VOTOS':
      return 'Mais Votados';
    case 'RECENTES':
      return 'Mais Recentes';
    case 'POPULARIDADE':
    default:
      return 'Em Alta (Populares)';
  }
}

export function formatYearRangeLabel(
  yearFrom?: number | null,
  yearTo?: number | null
): string | null {
  const hasFrom = typeof yearFrom === 'number' && !Number.isNaN(yearFrom);
  const hasTo = typeof yearTo === 'number' && !Number.isNaN(yearTo);
  if (!hasFrom && !hasTo) return null;
  if (hasFrom && hasTo) {
    return yearFrom === yearTo ? `${yearFrom}` : `${yearFrom}–${yearTo}`;
  }
  if (hasFrom) return `A partir de ${yearFrom}`;
  return `Até ${yearTo}`;
}

export function buildTmdbUrl(highlight: {
  title: string;
  type?: string | null;
  id?: number | string | null;
  tmdbId?: number | string | null;
  tmdbUrl?: string | null;
}): string {
  if (highlight.tmdbUrl && highlight.tmdbUrl.trim()) {
    return highlight.tmdbUrl.trim();
  }

  const normalizedType = (highlight.type || '').toUpperCase();
  const isSeries = normalizedType === 'SERIES' || normalizedType === 'TV';
  const isMovie = normalizedType === 'MOVIE';

  const tmdbId = highlight.tmdbId ?? highlight.id;
  if (tmdbId !== undefined && tmdbId !== null && String(tmdbId).trim() !== '') {
    const mediaPath = isSeries ? 'tv' : 'movie';
    return `https://www.themoviedb.org/${mediaPath}/${encodeURIComponent(String(tmdbId).trim())}`;
  }

  const query = encodeURIComponent(highlight.title.trim());
  if (isSeries) {
    return `https://www.themoviedb.org/search/tv?query=${query}`;
  }
  if (isMovie) {
    return `https://www.themoviedb.org/search/movie?query=${query}`;
  }
  return `https://www.themoviedb.org/search?query=${query}`;
}
