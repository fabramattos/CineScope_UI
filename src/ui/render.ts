import type {
  AvailableCategoryResponse,
  ItemResponse,
  MediaTypeParam,
  RankingCriterion,
  ResultsResponse,
  TitleHighlightResponse,
} from '../types/api';
import {
  buildTmdbUrl,
  extractYear,
  formatCurrencyBRL,
  formatHighlightSortLabel,
  formatMediaTypeLabel,
  formatMonetizationLabel,
  formatNumber,
  formatOperatorLabel,
  formatRating,
  formatYearRangeLabel,
  getPlatformTheme,
} from '../utils/formatters';
import {
  evaluateStreamingRanking,
  RANKING_CRITERIA,
  type RankedComparison,
  type RankedStreamingItem,
} from '../utils/ranking';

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
    container.appendChild(
      createEl('p', 'categories-empty', 'Nenhuma categoria carregada.')
    );
    return;
  }

  categories.forEach((category) => {
    const isSeriesDisabled = mediaType === 'SERIES' && !category.supportsSeries;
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

    chip.appendChild(createEl('span', 'chip-name', category.name));

    if (!category.supportsSeries) {
      const movieOnlyTag = createEl('span', 'chip-badge', 'Filmes');
      movieOnlyTag.title = 'Categoria disponível apenas para filmes';
      chip.appendChild(movieOnlyTag);
    }

    chip.addEventListener('click', () => onToggle(category.code));
    container.appendChild(chip);
  });
}

export function renderLoadingState(container: HTMLElement): void {
  container.innerHTML = '';

  const wrapper = createEl('div', 'loading-dashboard');
  const winnerSkeleton = createEl('div', 'skeleton-card');
  winnerSkeleton.appendChild(createEl('div', 'skeleton-line skeleton-title'));
  winnerSkeleton.appendChild(createEl('div', 'skeleton-line skeleton-metric'));

  const chartSkeleton = createEl('div', 'skeleton-card');
  for (let i = 0; i < 4; i += 1) {
    chartSkeleton.appendChild(createEl('div', 'skeleton-line skeleton-bar'));
  }

  wrapper.appendChild(winnerSkeleton);
  wrapper.appendChild(chartSkeleton);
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
    errorCode
      ? `Não foi possível concluir a busca (${errorCode})`
      : 'Não foi possível concluir a busca'
  );
  const desc = createEl('p', 'api-error-desc', message);

  content.appendChild(title);
  content.appendChild(desc);
  box.appendChild(icon);
  box.appendChild(content);
  container.appendChild(box);
}

export interface ComparisonRenderCallbacks {
  onSelectCriterion: (criterion: RankingCriterion) => void;
  onInspectStreaming: (streamingName: string) => void;
}

export function renderComparisonDashboard(
  summaryContainer: HTMLElement,
  dashboardContainer: HTMLElement,
  data: ResultsResponse,
  criterion: RankingCriterion,
  inspectedStreamingName: string | null,
  callbacks: ComparisonRenderCallbacks
): { renderedCount: number; activeStreaming: string | null } {
  summaryContainer.innerHTML = '';
  dashboardContainer.innerHTML = '';

  if (!data || typeof data !== 'object') {
    renderErrorState(dashboardContainer, 'Resposta inválida recebida da API.');
    return { renderedCount: 0, activeStreaming: null };
  }

  const validResults = Array.isArray(data.results)
    ? data.results.filter(isValidStreamingItem)
    : [];

  renderContextPillsAndCriteriaBar(
    summaryContainer,
    data,
    validResults.length,
    criterion,
    callbacks.onSelectCriterion
  );

  if (validResults.length === 0) {
    dashboardContainer.appendChild(
      createEl(
        'p',
        'no-results',
        'Nenhuma plataforma retornou dados para os filtros informados.'
      )
    );
    return { renderedCount: 0, activeStreaming: null };
  }

  const comparison = evaluateStreamingRanking(validResults, criterion);

  const activeEntry =
    comparison.items.find((entry) => entry.item.streaming === inspectedStreamingName) ??
    comparison.winner ??
    comparison.items[0] ??
    null;

  // 1. Winner Spotlight Card
  dashboardContainer.appendChild(buildWinnerSpotlight(comparison));

  // 2. Dynamic Horizontal Bar Chart (scales cleanly from 4 to 10+ streamings)
  dashboardContainer.appendChild(
    buildDynamicBarChart(
      comparison,
      activeEntry?.item.streaming ?? null,
      callbacks.onInspectStreaming
    )
  );

  // 3. On-demand Highlights Drawer for the clicked streaming (defaults to winner)
  if (activeEntry) {
    dashboardContainer.appendChild(buildInspectedStreamingPanel(activeEntry));
  }

  return {
    renderedCount: validResults.length,
    activeStreaming: activeEntry?.item.streaming ?? null,
  };
}

function renderContextPillsAndCriteriaBar(
  container: HTMLElement,
  data: ResultsResponse,
  streamingCount: number,
  activeCriterion: RankingCriterion,
  onSelectCriterion: (criterion: RankingCriterion) => void
): void {
  const wrapper = createEl('div', 'results-context-bar');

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
  if (data.sortBy) {
    metaChips.appendChild(
      createEl('span', 'summary-pill', `Destaques: ${formatHighlightSortLabel(data.sortBy)}`)
    );
  }
  const periodLabel = formatYearRangeLabel(data.yearFrom, data.yearTo);
  if (periodLabel) {
    metaChips.appendChild(
      createEl('span', 'summary-pill', `Período: ${periodLabel}`)
    );
  }
  metaChips.appendChild(
    createEl('span', 'summary-pill', `Streamings comparados: ${streamingCount}`)
  );

  wrapper.appendChild(metaChips);

  // Interactive criterion switcher (re-ranks client-side in 0ms)
  const switcherBlock = createEl('div', 'criterion-switcher-block');
  switcherBlock.appendChild(
    createEl('span', 'criterion-switcher-label', 'Critério do ranking:')
  );

  const tabs = createEl('div', 'criterion-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Critério de ranking da comparação');

  RANKING_CRITERIA.forEach((def) => {
    const btn = createEl('button', 'criterion-tab', def.label) as HTMLButtonElement;
    btn.type = 'button';
    btn.title = def.description;
    btn.setAttribute('role', 'tab');
    const isActive = def.id === activeCriterion;
    btn.setAttribute('aria-selected', String(isActive));
    if (isActive) btn.classList.add('active');

    btn.addEventListener('click', () => onSelectCriterion(def.id));
    tabs.appendChild(btn);
  });

  switcherBlock.appendChild(tabs);
  wrapper.appendChild(switcherBlock);
  container.appendChild(wrapper);
}

function buildWinnerSpotlight(comparison: RankedComparison): HTMLElement {
  const card = createEl('section', 'winner-spotlight');
  card.setAttribute('aria-label', 'Vencedor do critério selecionado');

  if (comparison.missingPriceData) {
    card.classList.add('is-empty');
    const notice = createEl('div', 'winner-empty-state');
    notice.appendChild(createEl('span', 'winner-crown', '💳'));
    const textCol = createEl('div', 'winner-empty-copy');
    textCol.appendChild(
      createEl(
        'h3',
        undefined,
        'Critério de Custo-Benefício aguardando dados de preço na API'
      )
    );
    textCol.appendChild(
      createEl(
        'p',
        undefined,
        'O campo referenceMonthlyPrice ainda está retornando nulo pelo backend. Selecione outro critério acima ou habilite o preço na API para calcular R$/título automaticamente.'
      )
    );
    notice.appendChild(textCol);
    card.appendChild(notice);
    return card;
  }

  const winner = comparison.winner;
  if (!winner) {
    card.classList.add('is-empty');
    const notice = createEl('div', 'winner-empty-state');
    notice.appendChild(createEl('span', 'winner-crown', '🔎'));
    const textCol = createEl('div', 'winner-empty-copy');
    textCol.appendChild(
      createEl('h3', undefined, 'Nenhum vencedor encontrado para este filtro')
    );
    textCol.appendChild(
      createEl(
        'p',
        undefined,
        'Nenhuma plataforma retornou títulos suficientes para o critério escolhido.'
      )
    );
    notice.appendChild(textCol);
    card.appendChild(notice);
    return card;
  }

  const theme = getPlatformTheme(winner.item.streaming);
  card.style.setProperty('--platform-accent', theme.accentColor);
  card.style.setProperty('--platform-soft', theme.softBg);

  const mainRow = createEl('div', 'winner-spotlight-main');

  // Left: Symbol + Name + Criterion tag
  const identity = createEl('div', 'winner-identity');
  const badge = createEl('div', 'winner-platform-badge', theme.badgeText);
  const titleWrap = createEl('div', 'winner-title-wrap');

  const eyebrow = createEl(
    'span',
    'winner-eyebrow',
    `🏆 Campeão em ${comparison.criterion.label}`
  );
  const name = createEl('h3', 'winner-platform-name', winner.item.streaming);

  const subTags = createEl('div', 'winner-subtags');
  const monetization = formatMonetizationLabel(winner.item.monetizationModel);
  if (monetization) {
    subTags.appendChild(createEl('span', 'monetization-pill', monetization));
  }
  const monthlyPrice = formatCurrencyBRL(winner.item.referenceMonthlyPrice);
  if (monthlyPrice) {
    subTags.appendChild(createEl('span', 'price-pill', `${monthlyPrice}/mês`));
  }
  if (winner.topHighlight) {
    subTags.appendChild(
      createEl(
        'span',
        'top-pick-pill',
        `Destaque: ${winner.topHighlight.title} (★ ${formatRating(winner.topHighlightRating)})`
      )
    );
  }

  titleWrap.appendChild(eyebrow);
  titleWrap.appendChild(name);
  if (subTags.childElementCount > 0) {
    titleWrap.appendChild(subTags);
  }

  identity.appendChild(badge);
  identity.appendChild(titleWrap);
  mainRow.appendChild(identity);

  // Right: Key metric + supporting stats
  const stats = createEl('div', 'winner-stats');

  const primaryStat = createEl('div', 'winner-primary-stat');
  primaryStat.appendChild(
    createEl('div', 'winner-primary-value', winner.formattedMetric)
  );
  primaryStat.appendChild(
    createEl('div', 'winner-primary-label', comparison.criterion.shortLabel)
  );

  const secondaryStats = createEl('div', 'winner-secondary-stats');
  secondaryStats.appendChild(
    createEl(
      'div',
      'secondary-stat-pill',
      `📚 ${formatNumber(winner.totalTitles)} títulos`
    )
  );
  secondaryStats.appendChild(
    createEl(
      'div',
      'secondary-stat-pill',
      `★ ${formatRating(winner.averageRating)} média`
    )
  );
  secondaryStats.appendChild(
    createEl(
      'div',
      'secondary-stat-pill',
      `⚡ ${winner.balancedScore.toFixed(2).replace('.', ',')} pts equilíbrio`
    )
  );

  stats.appendChild(primaryStat);
  stats.appendChild(secondaryStats);
  mainRow.appendChild(stats);

  card.appendChild(mainRow);
  return card;
}

function buildDynamicBarChart(
  comparison: RankedComparison,
  inspectedStreamingName: string | null,
  onInspectStreaming: (streamingName: string) => void
): HTMLElement {
  const section = createEl('section', 'chart-panel');
  section.setAttribute('aria-label', 'Gráfico comparativo de streamings');

  const header = createEl('div', 'chart-header');
  const titleBlock = createEl('div', 'chart-title-block');
  titleBlock.appendChild(
    createEl(
      'h3',
      'chart-title',
      `Comparativo Geral — ${comparison.criterion.label}`
    )
  );
  titleBlock.appendChild(
    createEl('p', 'chart-subtitle', comparison.criterion.description)
  );
  header.appendChild(titleBlock);

  header.appendChild(
    createEl('span', 'chart-formula-badge', comparison.criterion.formulaHint)
  );
  section.appendChild(header);

  const barsList = createEl('div', 'chart-bars-list');

  comparison.items.forEach((entry) => {
    const theme = getPlatformTheme(entry.item.streaming);
    const isSelected = entry.item.streaming === inspectedStreamingName;
    const isWinner =
      comparison.winner?.item.streaming === entry.item.streaming && !entry.hasError;

    const row = createEl('button', 'chart-row') as HTMLButtonElement;
    row.type = 'button';
    row.style.setProperty('--platform-accent', theme.accentColor);
    row.style.setProperty('--platform-soft', theme.softBg);
    row.setAttribute('aria-pressed', String(isSelected));
    row.title = `Clique para ver os destaques de ${entry.item.streaming}`;

    if (isSelected) row.classList.add('is-selected');
    if (isWinner) row.classList.add('is-winner');
    if (entry.hasError) row.classList.add('has-error');

    // Left: Rank + Symbol + Name
    const leftCol = createEl('div', 'chart-row-label');
    leftCol.appendChild(
      createEl(
        'span',
        isWinner ? 'chart-rank chart-rank-first' : 'chart-rank',
        entry.hasError ? '!' : `#${entry.rank}`
      )
    );
    leftCol.appendChild(createEl('span', 'chart-platform-badge', theme.badgeText));

    const nameSpan = createEl('span', 'chart-platform-name', entry.item.streaming);
    leftCol.appendChild(nameSpan);
    row.appendChild(leftCol);

    // Center: Bar track & fill
    const barCol = createEl('div', 'chart-bar-track');
    if (entry.hasError) {
      barCol.appendChild(
        createEl('span', 'chart-error-text', entry.item.error || 'Erro na consulta')
      );
    } else {
      const fill = createEl('div', 'chart-bar-fill');
      fill.style.width = `${entry.barPercent}%`;
      barCol.appendChild(fill);
    }
    row.appendChild(barCol);

    // Right: Formatted value + subtext
    const valueCol = createEl('div', 'chart-row-value');
    valueCol.appendChild(createEl('strong', 'chart-metric-main', entry.formattedMetric));
    if (entry.metricSubtext) {
      valueCol.appendChild(createEl('span', 'chart-metric-sub', entry.metricSubtext));
    }
    row.appendChild(valueCol);

    row.addEventListener('click', () => onInspectStreaming(entry.item.streaming));
    barsList.appendChild(row);
  });

  section.appendChild(barsList);
  section.appendChild(
    createEl(
      'p',
      'chart-interaction-tip',
      'Clique em qualquer streaming no gráfico acima para inspecionar seus 5 destaques e abrir no TMDB.'
    )
  );

  return section;
}

function buildInspectedStreamingPanel(entry: RankedStreamingItem): HTMLElement {
  const { item } = entry;
  const theme = getPlatformTheme(item.streaming);

  const panel = createEl('section', 'inspected-panel');
  panel.style.setProperty('--platform-accent', theme.accentColor);
  panel.style.setProperty('--platform-soft', theme.softBg);
  panel.setAttribute('aria-label', `Destaques de ${item.streaming}`);

  const header = createEl('div', 'inspected-header');
  const titleGroup = createEl('div', 'inspected-title-group');
  titleGroup.appendChild(createEl('span', 'platform-badge', theme.badgeText));

  const textWrap = createEl('div', 'inspected-title-text');
  textWrap.appendChild(
    createEl('h3', undefined, `Destaques de ${item.streaming}`)
  );

  const metaLine: string[] = [
    `${formatNumber(entry.totalTitles)} títulos no catálogo`,
    `Nota média ${formatRating(entry.averageRating)}`,
  ];
  const formattedPrice = formatCurrencyBRL(item.referenceMonthlyPrice);
  if (formattedPrice) {
    metaLine.push(`${formattedPrice}/mês`);
  }
  textWrap.appendChild(createEl('p', 'inspected-meta-line', metaLine.join(' • ')));
  titleGroup.appendChild(textWrap);
  header.appendChild(titleGroup);

  header.appendChild(
    createEl('span', 'rank-badge', `#${entry.rank} no critério atual`)
  );
  panel.appendChild(header);

  if (item.error) {
    const errorBox = createEl('div', 'platform-error-box');
    errorBox.appendChild(createEl('strong', undefined, 'Falha ao consultar esta plataforma'));
    errorBox.appendChild(createEl('p', 'error-msg', item.error));
    panel.appendChild(errorBox);
    return panel;
  }

  const highlights = Array.isArray(item.highlights) ? item.highlights : [];
  if (highlights.length === 0) {
    panel.appendChild(
      createEl(
        'p',
        'highlights-empty',
        'Nenhum título de destaque disponível para esta combinação.'
      )
    );
    return panel;
  }

  const highlightsGrid = createEl('div', 'highlights-grid');
  highlights.forEach((highlight) => {
    if (highlight && typeof highlight === 'object' && highlight.title) {
      highlightsGrid.appendChild(buildHighlightCard(highlight));
    }
  });
  panel.appendChild(highlightsGrid);

  return panel;
}

function buildHighlightCard(highlight: TitleHighlightResponse): HTMLElement {
  const tile = createEl('div', 'highlight-card');

  const posterLink = document.createElement('a');
  posterLink.className = 'highlight-poster-wrap';
  posterLink.href = buildTmdbUrl(highlight);
  posterLink.target = '_blank';
  posterLink.rel = 'noopener noreferrer';
  posterLink.title = `Abrir "${highlight.title}" no TMDB`;
  posterLink.setAttribute('aria-label', `Abrir ${highlight.title} no TMDB`);

  if (highlight.posterUrl) {
    const img = document.createElement('img');
    img.className = 'highlight-poster';
    img.src = highlight.posterUrl;
    img.alt = `Pôster de ${highlight.title}`;
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      img.remove();
      posterLink.appendChild(createPosterFallback(highlight.title));
    });
    posterLink.appendChild(img);
  } else {
    posterLink.appendChild(createPosterFallback(highlight.title));
  }

  posterLink.appendChild(
    createEl('span', 'highlight-type-badge', formatMediaTypeLabel(highlight.type))
  );

  if (typeof highlight.averageRating === 'number' && highlight.averageRating > 0) {
    posterLink.appendChild(
      createEl(
        'span',
        'highlight-score-badge',
        `★ ${formatRating(highlight.averageRating)}`
      )
    );
  }

  tile.appendChild(posterLink);

  const info = createEl('div', 'highlight-info');
  const titleEl = createEl('div', 'highlight-title', highlight.title);
  titleEl.title = highlight.title;
  info.appendChild(titleEl);

  const year = extractYear(highlight.releaseDate);
  const votes =
    typeof highlight.totalVotes === 'number' && highlight.totalVotes > 0
      ? `${formatNumber(highlight.totalVotes)} votos`
      : null;
  const subParts = [year, votes].filter(Boolean).join(' • ');

  const metaEl = createEl('div', 'highlight-meta', subParts || 'TMDB');
  const tooltipParts: string[] = [];
  if (typeof highlight.totalVotes === 'number' && highlight.totalVotes > 0) {
    tooltipParts.push(`${formatNumber(highlight.totalVotes)} votos no TMDB`);
  } else {
    tooltipParts.push('Sem votos registrados no TMDB');
  }
  if (typeof highlight.averageRating === 'number' && highlight.averageRating > 0) {
    tooltipParts.push(`Nota: ${formatRating(highlight.averageRating)}/10`);
  }
  if (highlight.releaseDate) {
    tooltipParts.push(`Lançamento: ${highlight.releaseDate}`);
  }
  metaEl.title = tooltipParts.join(' • ');
  info.appendChild(metaEl);

  tile.appendChild(info);
  return tile;
}

function createPosterFallback(title: string): HTMLElement {
  const fallback = createEl('div', 'poster-fallback');
  fallback.appendChild(createEl('span', 'poster-fallback-icon', '🎬'));
  fallback.appendChild(createEl('span', 'poster-fallback-title', title));
  return fallback;
}
