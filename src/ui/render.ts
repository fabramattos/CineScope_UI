import type {
  AvailableCategoryResponse,
  ItemResponse,
  MediaTypeParam,
  ResultsResponse,
  TitleHighlightResponse,
} from '../types/api';
import {
  extractYear,
  formatCurrencyBRL,
  formatMediaTypeLabel,
  formatMonetizationLabel,
  formatNumber,
  formatOperatorLabel,
  formatRating,
  getPlatformTheme,
} from '../utils/formatters';

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function isValidStreamingItem(item: unknown): item is ItemResponse {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<ItemResponse>;
  return typeof candidate.streaming === 'string' && candidate.streaming.trim().length > 0;
}

export function renderCategoryChips(
  container: HTMLElement,
  categories: AvailableCategoryResponse[],
  selectedCodes: Set<string>,
  mediaType: MediaTypeParam,
  onToggle: (code: string) => void
): void {
  container.innerHTML = '';

  if (!Array.isArray(categories) || categories.length === 0) {
    const empty = createEl(
      'p',
      'categories-empty',
      'Nenhuma categoria carregada.'
    );
    container.appendChild(empty);
    return;
  }

  categories.forEach((category) => {
    const isSeriesDisabled = mediaType === 'SERIE' && !category.supportsSeries;
    const isSelected = selectedCodes.has(category.code) && !isSeriesDisabled;

    const chip = createEl('button', 'category-chip') as HTMLButtonElement;
    chip.type = 'button';
    chip.dataset.code = category.code;
    chip.setAttribute('aria-pressed', String(isSelected));

    if (isSelected) {
      chip.classList.add('selected');
    }
    if (isSeriesDisabled) {
      chip.classList.add('disabled');
      chip.disabled = true;
      chip.title = `${category.name} está disponível apenas para filmes no TMDB.`;
    }

    const nameSpan = createEl('span', 'chip-name', category.name);
    chip.appendChild(nameSpan);

    if (!category.supportsSeries) {
      const movieOnlyTag = createEl('span', 'chip-badge', 'Filmes');
      movieOnlyTag.title = 'Categoria disponível apenas para filmes';
      chip.appendChild(movieOnlyTag);
    }

    chip.addEventListener('click', () => onToggle(category.code));
    container.appendChild(chip);
  });
}

export function renderLoadingState(container: HTMLElement, skeletonCount = 4): void {
  container.innerHTML = '';

  const count = Math.max(2, skeletonCount);
  const wrapper = createEl('div', 'loading-skeletons');
  for (let i = 0; i < count; i += 1) {
    const card = createEl('div', 'skeleton-card');
    card.appendChild(createEl('div', 'skeleton-line skeleton-title'));
    card.appendChild(createEl('div', 'skeleton-line skeleton-metric'));
    const posters = createEl('div', 'skeleton-posters');
    for (let j = 0; j < 5; j += 1) {
      posters.appendChild(createEl('div', 'skeleton-poster'));
    }
    card.appendChild(posters);
    wrapper.appendChild(card);
  }
  container.appendChild(wrapper);
}

export function renderErrorState(
  container: HTMLElement,
  message: string,
  errorCode?: string
): void {
  container.innerHTML = '';

  const box = createEl('div', 'api-error-banner');
  const icon = createEl('span', 'api-error-icon', '⚠️');
  const content = createEl('div', 'api-error-content');

  const title = createEl(
    'strong',
    'api-error-title',
    errorCode ? `Não foi possível concluir a busca (${errorCode})` : 'Não foi possível concluir a busca'
  );
  const desc = createEl('p', 'api-error-desc', message);

  content.appendChild(title);
  content.appendChild(desc);
  box.appendChild(icon);
  box.appendChild(content);
  container.appendChild(box);
}

export function renderComparisonResults(
  summaryContainer: HTMLElement,
  gridContainer: HTMLElement,
  data: ResultsResponse
): number {
  summaryContainer.innerHTML = '';
  gridContainer.innerHTML = '';

  if (!data || typeof data !== 'object') {
    renderErrorState(gridContainer, 'Resposta inválida recebida da API.');
    return 0;
  }

  const validResults = Array.isArray(data.results)
    ? data.results.filter(isValidStreamingItem)
    : [];

  renderSummaryBanner(summaryContainer, data, validResults);

  if (validResults.length === 0) {
    gridContainer.appendChild(
      createEl(
        'p',
        'no-results',
        'Nenhuma plataforma retornou dados para os filtros informados.'
      )
    );
    return 0;
  }

  const maxTitles = validResults.reduce((max, item) => {
    const count = typeof item.totalTitles === 'number' ? item.totalTitles : 0;
    return count > max ? count : max;
  }, 0);

  validResults.forEach((item, index) => {
    const isBest =
      Boolean(data.bestStreaming) &&
      item.streaming === data.bestStreaming &&
      !item.error;
    const card = buildPlatformResultCard(item, index + 1, isBest, maxTitles);
    gridContainer.appendChild(card);
  });

  return validResults.length;
}

function renderSummaryBanner(
  container: HTMLElement,
  data: ResultsResponse,
  validResults: ItemResponse[]
): void {
  const banner = createEl('div', 'results-summary-banner');

  const metaChips = createEl('div', 'summary-meta-chips');
  const categories = Array.isArray(data.categories) ? data.categories : [];
  if (categories.length > 0) {
    metaChips.appendChild(
      createEl('span', 'summary-pill', `Categorias: ${categories.join(', ')}`)
    );
  }

  if (data.operator) {
    metaChips.appendChild(
      createEl('span', 'summary-pill', `Combinação: ${formatOperatorLabel(data.operator)}`)
    );
  }

  if (data.region) {
    const regionLabel =
      data.region === 'BR'
        ? 'Brasil (BR)'
        : data.region === 'US'
          ? 'Estados Unidos (US)'
          : data.region;
    metaChips.appendChild(createEl('span', 'summary-pill', `Região: ${regionLabel}`));
  }

  if (data.mediaType) {
    metaChips.appendChild(
      createEl('span', 'summary-pill', `Formato: ${formatMediaTypeLabel(data.mediaType)}`)
    );
  }

  metaChips.appendChild(
    createEl('span', 'summary-pill', `Streamings comparados: ${validResults.length}`)
  );

  banner.appendChild(metaChips);

  const winnerRow = createEl('div', 'summary-winner');
  if (data.bestStreaming) {
    const bestItem = validResults.find((r) => r.streaming === data.bestStreaming);
    const crown = createEl('span', 'winner-crown', '🏆');
    const textWrap = createEl('div', 'winner-text');
    const label = createEl('span', 'winner-label', 'Melhor escolha para este filtro');
    const name = createEl('strong', 'winner-name', data.bestStreaming);
    textWrap.appendChild(label);
    textWrap.appendChild(name);

    if (bestItem && typeof bestItem.totalTitles === 'number') {
      const detail = createEl(
        'span',
        'winner-detail',
        `${formatNumber(bestItem.totalTitles)} títulos disponíveis`
      );
      textWrap.appendChild(detail);
    }

    winnerRow.appendChild(crown);
    winnerRow.appendChild(textWrap);
  } else {
    banner.classList.add('no-winner');
    const info = createEl(
      'span',
      'winner-detail',
      'Nenhum streaming atingiu títulos suficientes para eleger um vencedor neste filtro.'
    );
    winnerRow.appendChild(info);
  }

  banner.appendChild(winnerRow);
  container.appendChild(banner);
}

function buildPlatformResultCard(
  item: ItemResponse,
  rank: number,
  isBest: boolean,
  maxTitles: number
): HTMLElement {
  const theme = getPlatformTheme(item.streaming);
  const card = createEl('article', 'result-card');
  card.style.setProperty('--platform-accent', theme.accentColor);
  card.style.setProperty('--platform-soft', theme.softBg);

  if (isBest) {
    card.classList.add('is-best');
  }
  if (item.error) {
    card.classList.add('has-error');
  }

  // Header row
  const header = createEl('div', 'result-card-header');
  const brandGroup = createEl('div', 'platform-brand');

  const logoBadge = createEl('span', 'platform-badge', theme.badgeText);
  const nameCol = createEl('div', 'platform-title-col');
  const titleRow = createEl('div', 'platform-name-row');
  const streamingName = createEl('h3', 'streaming-name', item.streaming);
  titleRow.appendChild(streamingName);

  if (!item.error) {
    const rankBadge = createEl(
      'span',
      isBest ? 'rank-badge rank-first' : 'rank-badge',
      isBest ? `#1 • Melhor Opção` : `#${rank}`
    );
    titleRow.appendChild(rankBadge);
  }

  const subMeta = createEl('div', 'platform-submeta');
  const monetizationLabel = formatMonetizationLabel(item.monetizationModel);
  if (monetizationLabel) {
    subMeta.appendChild(createEl('span', 'monetization-pill', monetizationLabel));
  }

  const formattedPrice = formatCurrencyBRL(item.referenceMonthlyPrice);
  if (formattedPrice) {
    subMeta.appendChild(createEl('span', 'price-pill', `${formattedPrice}/mês`));
  }

  nameCol.appendChild(titleRow);
  if (subMeta.childElementCount > 0) {
    nameCol.appendChild(subMeta);
  }
  brandGroup.appendChild(logoBadge);
  brandGroup.appendChild(nameCol);
  header.appendChild(brandGroup);
  card.appendChild(header);

  if (item.error) {
    const errorBox = createEl('div', 'platform-error-box');
    errorBox.appendChild(createEl('strong', undefined, 'Falha ao consultar esta plataforma'));
    errorBox.appendChild(createEl('p', 'error-msg', item.error));
    card.appendChild(errorBox);
    return card;
  }

  // Metrics row
  const metrics = createEl('div', 'platform-metrics');

  const totalMetric = createEl('div', 'metric-block');
  totalMetric.appendChild(
    createEl('div', 'metric-value title-count', formatNumber(item.totalTitles))
  );
  totalMetric.appendChild(createEl('div', 'metric-label', 'Títulos no catálogo'));

  const ratingMetric = createEl('div', 'metric-block');
  const ratingValue = createEl('div', 'metric-value rating-value');
  ratingValue.appendChild(createEl('span', 'star-icon', '★'));
  ratingValue.appendChild(
    document.createTextNode(` ${formatRating(item.averageTopTitlesRating)}`)
  );
  ratingMetric.appendChild(ratingValue);
  ratingMetric.appendChild(createEl('div', 'metric-label', 'Nota média dos destaques'));

  metrics.appendChild(totalMetric);
  metrics.appendChild(ratingMetric);
  card.appendChild(metrics);

  // Relative catalog share bar
  const total = typeof item.totalTitles === 'number' ? item.totalTitles : 0;
  const sharePercent = maxTitles > 0 ? Math.round((total / maxTitles) * 100) : 0;
  const barSection = createEl('div', 'catalog-share');
  const barLabelRow = createEl('div', 'catalog-share-labels');
  barLabelRow.appendChild(createEl('span', undefined, 'Volume relativo na busca'));
  barLabelRow.appendChild(createEl('span', undefined, `${sharePercent}%`));
  const barTrack = createEl('div', 'catalog-share-track');
  const barFill = createEl('div', 'catalog-share-fill');
  barFill.style.width = `${sharePercent}%`;
  barTrack.appendChild(barFill);
  barSection.appendChild(barLabelRow);
  barSection.appendChild(barTrack);
  card.appendChild(barSection);

  // Highlights
  const highlightsSection = createEl('div', 'highlights-section');
  const highlightsTitle = createEl(
    'h4',
    'highlights-heading',
    'Principais destaques populares'
  );
  highlightsSection.appendChild(highlightsTitle);

  const highlights = Array.isArray(item.highlights) ? item.highlights : [];
  if (highlights.length === 0) {
    highlightsSection.appendChild(
      createEl(
        'p',
        'highlights-empty',
        'Nenhum título de destaque disponível para esta combinação.'
      )
    );
  } else {
    const highlightsGrid = createEl('div', 'highlights-grid');
    highlights.forEach((highlight) => {
      if (highlight && typeof highlight === 'object' && highlight.title) {
        highlightsGrid.appendChild(buildHighlightCard(highlight));
      }
    });
    highlightsSection.appendChild(highlightsGrid);
  }

  card.appendChild(highlightsSection);
  return card;
}

function buildHighlightCard(highlight: TitleHighlightResponse): HTMLElement {
  const tile = createEl('div', 'highlight-card');
  tile.title = highlight.title;

  const posterBox = createEl('div', 'highlight-poster-wrap');
  if (highlight.posterUrl) {
    const img = document.createElement('img');
    img.className = 'highlight-poster';
    img.src = highlight.posterUrl;
    img.alt = `Pôster de ${highlight.title}`;
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      img.remove();
      posterBox.appendChild(createPosterFallback(highlight.title));
    });
    posterBox.appendChild(img);
  } else {
    posterBox.appendChild(createPosterFallback(highlight.title));
  }

  const typeBadge = createEl(
    'span',
    'highlight-type-badge',
    formatMediaTypeLabel(highlight.type)
  );
  posterBox.appendChild(typeBadge);

  if (typeof highlight.averageRating === 'number' && highlight.averageRating > 0) {
    const scoreBadge = createEl(
      'span',
      'highlight-score-badge',
      `★ ${formatRating(highlight.averageRating)}`
    );
    posterBox.appendChild(scoreBadge);
  }

  tile.appendChild(posterBox);

  const info = createEl('div', 'highlight-info');
  info.appendChild(createEl('div', 'highlight-title', highlight.title));

  const year = extractYear(highlight.releaseDate);
  const votes = highlight.totalVotes ? `${formatNumber(highlight.totalVotes)} votos` : null;
  const subParts = [year, votes].filter(Boolean).join(' • ');
  info.appendChild(createEl('div', 'highlight-meta', subParts || 'TMDB'));

  tile.appendChild(info);
  return tile;
}

function createPosterFallback(title: string): HTMLElement {
  const fallback = createEl('div', 'poster-fallback');
  fallback.appendChild(createEl('span', 'poster-fallback-icon', '🎬'));
  fallback.appendChild(createEl('span', 'poster-fallback-title', title));
  return fallback;
}
