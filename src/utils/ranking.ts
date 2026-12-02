import type {
  ItemResponse,
  RankingCriterion,
  TitleHighlightResponse,
} from '../types/api';
import {
  formatCurrencyBRL,
  formatNumber,
  formatRating,
} from './formatters';

export interface CriterionDefinition {
  id: RankingCriterion;
  label: string;
  shortLabel: string;
  description: string;
  formulaHint: string;
}

export const RANKING_CRITERIA: ReadonlyArray<CriterionDefinition> = [
  {
    id: 'volume',
    label: 'Maior Catálogo',
    shortLabel: 'Total de Títulos',
    description: 'Prioriza o streaming com mais filmes e séries disponíveis no filtro.',
    formulaHint: 'Ordenado por totalTitles (decrescente).',
  },
  {
    id: 'rating',
    label: 'Melhor Nota Média',
    shortLabel: 'Nota Média',
    description: 'Prioriza a plataforma com maior nota média entre os títulos populares.',
    formulaHint: 'Ordenado por averageTopTitlesRating (0 a 10).',
  },
  {
    id: 'balanced',
    label: 'Equilíbrio (Volume × Nota)',
    shortLabel: 'Índice CineScope',
    description:
      'Considera o volume relativo ao maior catálogo (0 a 100%) multiplicado pela nota média (0 a 10).',
    formulaHint: 'Score = (títulos / máx. títulos × 100) × (nota média / 10).',
  },
  {
    id: 'top_highlight',
    label: 'Maior Nota Individual',
    shortLabel: 'Maior Nota',
    description: 'Destaca a plataforma que possui o título mais bem avaliado entre os destaques.',
    formulaHint: 'Ordenado pela maior nota individual (averageRating) nos destaques.',
  },
  {
    id: 'cost_benefit',
    label: 'Custo-Benefício',
    shortLabel: 'Preço / Título',
    description: 'Menor custo mensal por título disponível (requer referenceMonthlyPrice da API).',
    formulaHint: 'Ordenado por referenceMonthlyPrice / totalTitles (menor valor vence).',
  },
];

export interface RankedStreamingItem {
  item: ItemResponse;
  rank: number;
  hasError: boolean;
  hasData: boolean;
  totalTitles: number;
  averageRating: number;
  topHighlight: TitleHighlightResponse | null;
  topHighlightRating: number;
  balancedScore: number;
  pricePerTitle: number | null;
  metricValue: number | null;
  formattedMetric: string;
  metricSubtext: string;
  barPercent: number;
}

export interface RankedComparison {
  criterion: CriterionDefinition;
  winner: RankedStreamingItem | null;
  items: RankedStreamingItem[];
  missingPriceData: boolean;
}

export function getCriterionDefinition(criterion: RankingCriterion): CriterionDefinition {
  return RANKING_CRITERIA.find((c) => c.id === criterion) ?? RANKING_CRITERIA[0];
}

export function getBestRatedHighlight(item: ItemResponse): TitleHighlightResponse | null {
  if (item.bestRatedHighlight && item.bestRatedHighlight.title) {
    return item.bestRatedHighlight;
  }
  const highlights = Array.isArray(item.highlights) ? item.highlights : [];
  let best: TitleHighlightResponse | null = null;
  let bestScore = -1;

  highlights.forEach((h) => {
    if (!h || typeof h !== 'object' || !h.title) return;
    const score = typeof h.averageRating === 'number' ? roundToTwoDecimals(h.averageRating) : 0;
    if (score > bestScore) {
      bestScore = score;
      best = h;
    }
  });

  return best;
}

function roundToTwoDecimals(value: number): number {
  return Number(value.toFixed(2));
}

function getComparableMonthlyPrice(item: ItemResponse): number {
  const price = item.referenceMonthlyPrice;
  if (typeof price === 'number' && !Number.isNaN(price)) {
    return price;
  }
  return Number.POSITIVE_INFINITY;
}

function computePricePerTitle(item: ItemResponse, totalTitles: number): number | null {
  if (typeof item.pricePerTitle === 'number' && !Number.isNaN(item.pricePerTitle)) {
    return item.pricePerTitle;
  }
  if (
    typeof item.referenceMonthlyPrice === 'number' &&
    !Number.isNaN(item.referenceMonthlyPrice) &&
    totalTitles > 0
  ) {
    return item.referenceMonthlyPrice / totalTitles;
  }
  return null;
}

function formatPricePerTitle(value: number | null): string {
  if (value === null || Number.isNaN(value)) return 'Sem preço';
  if (value === 0) return 'Gratuito';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: value < 0.1 ? 3 : 2,
    maximumFractionDigits: value < 0.1 ? 3 : 2,
  }).format(value);
}

export function evaluateStreamingRanking(
  rawItems: ItemResponse[],
  criterionId: RankingCriterion
): RankedComparison {
  const criterion = getCriterionDefinition(criterionId);

  const validVolumeMax = rawItems.reduce((max, item) => {
    if (item.error) return max;
    const count = typeof item.totalTitles === 'number' ? item.totalTitles : 0;
    return count > max ? count : max;
  }, 0);

  const enriched: RankedStreamingItem[] = rawItems.map((item) => {
    const hasError = Boolean(item.error);
    const totalTitles = !hasError && typeof item.totalTitles === 'number' ? item.totalTitles : 0;
    const averageRating =
      !hasError && typeof item.averageTopTitlesRating === 'number'
        ? roundToTwoDecimals(item.averageTopTitlesRating)
        : 0;

    const topHighlight = !hasError ? getBestRatedHighlight(item) : null;
    const topHighlightRating =
      topHighlight && typeof topHighlight.averageRating === 'number'
        ? roundToTwoDecimals(topHighlight.averageRating)
        : 0;

    const volumeRelativePercent = validVolumeMax > 0 ? (totalTitles / validVolumeMax) * 100 : 0;
    const balancedScore =
      totalTitles > 0 && averageRating > 0
        ? roundToTwoDecimals(volumeRelativePercent * (averageRating / 10))
        : 0;

    const pricePerTitle = !hasError ? computePricePerTitle(item, totalTitles) : null;

    let metricValue: number | null = null;
    let formattedMetric = '—';
    let metricSubtext = '';
    let hasData = !hasError && totalTitles > 0;

    switch (criterionId) {
      case 'volume': {
        metricValue = hasError ? null : totalTitles;
        formattedMetric = hasError ? 'Erro' : `${formatNumber(totalTitles)} títulos`;
        metricSubtext =
          averageRating > 0 ? `Nota média ${formatRating(averageRating)}` : 'Sem avaliação';
        break;
      }
      case 'rating': {
        hasData = !hasError && averageRating > 0;
        metricValue = hasData ? averageRating : null;
        formattedMetric = hasError
          ? 'Erro'
          : averageRating > 0
            ? `★ ${formatRating(averageRating)}`
            : 'N/A';
        metricSubtext = `${formatNumber(totalTitles)} títulos`;
        break;
      }
      case 'balanced': {
        hasData = !hasError && totalTitles > 0;
        metricValue = hasData ? balancedScore : null;
        formattedMetric = hasError ? 'Erro' : `${balancedScore.toFixed(2).replace('.', ',')} pts`;
        metricSubtext = `${formatNumber(totalTitles)} títulos • ★ ${formatRating(averageRating)}`;
        break;
      }
      case 'top_highlight': {
        hasData = !hasError && topHighlightRating > 0;
        metricValue = hasData ? topHighlightRating : null;
        formattedMetric = hasError
          ? 'Erro'
          : topHighlightRating > 0
            ? `★ ${formatRating(topHighlightRating)}`
            : 'N/A';
        metricSubtext = topHighlight ? topHighlight.title : `${formatNumber(totalTitles)} títulos`;
        break;
      }
      case 'cost_benefit': {
        hasData = !hasError && pricePerTitle !== null && totalTitles > 0;
        metricValue = hasData ? pricePerTitle : null;
        formattedMetric = hasError
          ? 'Erro'
          : hasData
            ? `${formatPricePerTitle(pricePerTitle)}/título`
            : 'Aguardando preço';
        const monthly = formatCurrencyBRL(item.referenceMonthlyPrice);
        metricSubtext = monthly
          ? `${monthly}/mês • ${formatNumber(totalTitles)} títulos`
          : `${formatNumber(totalTitles)} títulos`;
        break;
      }
    }

    return {
      item,
      rank: 0,
      hasError,
      hasData,
      totalTitles,
      averageRating,
      topHighlight,
      topHighlightRating,
      balancedScore,
      pricePerTitle,
      metricValue,
      formattedMetric,
      metricSubtext,
      barPercent: 0,
    };
  });

  // Sort according to criterion
  enriched.sort((a, b) => {
    if (a.hasError !== b.hasError) return a.hasError ? 1 : -1;
    if (a.hasData !== b.hasData) return a.hasData ? -1 : 1;

    if (criterionId === 'cost_benefit') {
      const aVal = a.pricePerTitle ?? Number.POSITIVE_INFINITY;
      const bVal = b.pricePerTitle ?? Number.POSITIVE_INFINITY;
      if (aVal !== bVal) return aVal - bVal;
    } else {
      const aVal = a.metricValue ?? -1;
      const bVal = b.metricValue ?? -1;
      if (bVal !== aVal) return bVal - aVal;
    }

    // Tie-breakers: lowest monthly price wins, then largest catalog, then highest average rating
    const aPrice = getComparableMonthlyPrice(a.item);
    const bPrice = getComparableMonthlyPrice(b.item);
    if (aPrice !== bPrice) return aPrice - bPrice;

    if (b.totalTitles !== a.totalTitles) return b.totalTitles - a.totalTitles;
    return b.averageRating - a.averageRating;
  });

  // Compute bar widths (0..100%)
  const validValues = enriched
    .filter((e) => e.hasData && e.metricValue !== null)
    .map((e) => e.metricValue as number);

  const maxVal = validValues.length > 0 ? Math.max(...validValues) : 0;
  const minVal = validValues.length > 0 ? Math.min(...validValues) : 0;

  enriched.forEach((entry, idx) => {
    entry.rank = idx + 1;

    if (!entry.hasData || entry.metricValue === null) {
      entry.barPercent = 0;
      return;
    }

    if (criterionId === 'rating' || criterionId === 'top_highlight') {
      entry.barPercent = Math.max(8, Math.min(100, Math.round((entry.metricValue / 10) * 100)));
    } else if (criterionId === 'balanced') {
      entry.barPercent =
        entry.metricValue > 0 ? Math.max(8, Math.min(100, Math.round(entry.metricValue))) : 0;
    } else if (criterionId === 'cost_benefit') {
      // Lower cost per title = longer bar (better cost-benefit)
      if (entry.metricValue === 0) {
        entry.barPercent = 100;
      } else if (maxVal === minVal) {
        entry.barPercent = 100;
      } else {
        const efficiency = minVal / entry.metricValue;
        entry.barPercent = Math.max(12, Math.min(100, Math.round(efficiency * 100)));
      }
    } else {
      entry.barPercent = maxVal > 0 ? Math.max(6, Math.round((entry.metricValue / maxVal) * 100)) : 0;
    }
  });

  const winner = enriched.find((e) => e.hasData && !e.hasError) ?? null;
  const missingPriceData =
    criterionId === 'cost_benefit' && enriched.every((e) => e.pricePerTitle === null);

  return {
    criterion,
    winner,
    items: enriched,
    missingPriceData,
  };
}
