export interface PlatformMeta {
  id: string;
  accentColor: string;
  softBg: string;
  badgeText: string;
  tagline: string;
}

const PLATFORM_META_MAP: Record<string, PlatformMeta> = {
  netflix: {
    id: 'netflix',
    accentColor: '#e50914',
    softBg: 'rgba(229, 9, 20, 0.14)',
    badgeText: 'N',
    tagline: 'Produções originais premiadas, séries populares e catálogo variado por assinatura.',
  },
  'amazon prime video': {
    id: 'prime',
    accentColor: '#00a8e1',
    softBg: 'rgba(0, 168, 225, 0.14)',
    badgeText: 'P',
    tagline: 'Catálogo robusto de filmes e séries incluídos no Prime (flatrate, sem aluguel/compra).',
  },
  'disney+': {
    id: 'disney',
    accentColor: '#113ccf',
    softBg: 'rgba(17, 60, 207, 0.18)',
    badgeText: 'D+',
    tagline: 'Disney, Pixar, Marvel, Star Wars e National Geographic.',
  },
  max: {
    id: 'max',
    accentColor: '#3b82f6',
    softBg: 'rgba(59, 130, 246, 0.16)',
    badgeText: 'M',
    tagline: 'Séries HBO, Warner Bros., DC e cinema autoral.',
  },
};

export function getPlatformMeta(name: string): PlatformMeta {
  const key = name.trim().toLowerCase();
  return (
    PLATFORM_META_MAP[key] ?? {
      id: 'default',
      accentColor: '#8b5cf6',
      softBg: 'rgba(139, 92, 246, 0.14)',
      badgeText: name.slice(0, 2).toUpperCase(),
      tagline: 'Plataforma de streaming de vídeo monitorada pelo CineScope.',
    }
  );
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
  return value.toFixed(1).replace('.', ',');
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

export function formatMediaTypeLabel(type: string): string {
  const normalized = type.toUpperCase();
  if (normalized === 'MOVIE' || normalized === 'FILME') return 'Filme';
  if (normalized === 'SERIES' || normalized === 'SERIE') return 'Série';
  if (normalized === 'ALL' || normalized === 'TODOS') return 'Filmes e Séries';
  return type;
}

export function formatMonetizationLabel(model: string): string {
  const normalized = model.toLowerCase();
  if (normalized === 'flatrate') return 'Assinatura';
  if (normalized === 'free') return 'Gratuito';
  if (normalized === 'ads') return 'Com Anúncios';
  return model;
}

export function formatOperatorLabel(operator?: string): string {
  const normalized = (operator || 'OR').toUpperCase();
  if (normalized === 'AND' || normalized === 'E') {
    return 'E (todas juntas)';
  }
  return 'OU (qualquer uma)';
}
