import './styles/main.css';
import {
  CineScopeApiError,
  fetchAvailableCategories,
  fetchStreamingComparison,
} from './services/cineScopeApi';
import type {
  AvailableCategoryResponse,
  CategoryOperatorParam,
  HighlightSortParam,
  MediaTypeParam,
  RankingCriterion,
  ResultsResponse,
  SearchRegion,
} from './types/api';
import {
  renderCategoryChips,
  renderComparisonDashboard,
  renderErrorState,
  renderLoadingState,
} from './ui/render';
import { formatYearRangeLabel } from './utils/formatters';

interface AppState {
  categories: AvailableCategoryResponse[];
  selectedCategories: Set<string>;
  operator: CategoryOperatorParam;
  mediaType: MediaTypeParam;
  region: SearchRegion;
  highlightSort: HighlightSortParam;
  yearFrom: number | null;
  yearTo: number | null;
  rankingCriterion: RankingCriterion;
  lastResults: ResultsResponse | null;
  inspectedStreaming: string | null;
  isLoadingCategories: boolean;
  isSearching: boolean;
}

const state: AppState = {
  categories: [],
  selectedCategories: new Set<string>(),
  operator: 'OR',
  mediaType: 'ALL',
  region: 'BR',
  highlightSort: 'POPULARIDADE',
  yearFrom: null,
  yearTo: null,
  rankingCriterion: 'volume',
  lastResults: null,
  inspectedStreaming: null,
  isLoadingCategories: false,
  isSearching: false,
};

const MIN_VALID_YEAR = 1900;
const MAX_VALID_YEAR = new Date().getFullYear() + 1;

let activeSearchController: AbortController | null = null;
let activeCategoriesController: AbortController | null = null;

document.addEventListener('DOMContentLoaded', () => {
  const categoriesContainer = document.getElementById('categoriesContainer') as HTMLElement;
  const categoriesErrorMsg = document.getElementById('categoriesErrorMsg') as HTMLElement;
  const selectedCountBadge = document.getElementById('selectedCountBadge') as HTMLElement;
  const validationHint = document.getElementById('validationHint') as HTMLElement;
  const compareBtn = document.getElementById('compareBtn') as HTMLButtonElement;
  const clearCategoriesBtn = document.getElementById('clearCategoriesBtn') as HTMLButtonElement;
  const rankingCriterionSelect = document.getElementById(
    'rankingCriterionSelect'
  ) as HTMLSelectElement;
  const highlightSortSelect = document.getElementById(
    'highlightSortSelect'
  ) as HTMLSelectElement;
  const yearFromInput = document.getElementById('yearFromInput') as HTMLInputElement;
  const yearToInput = document.getElementById('yearToInput') as HTMLInputElement;

  const resultsSection = document.getElementById('resultsSection') as HTMLElement;
  const resultsSummary = document.getElementById('resultsSummary') as HTMLElement;
  const resultsDashboard = document.getElementById('resultsDashboard') as HTMLElement;

  const mediaInputs = document.querySelectorAll<HTMLInputElement>('input[name="mediaType"]');
  const regionInputs = document.querySelectorAll<HTMLInputElement>('input[name="searchRegion"]');
  const operatorInputs = document.querySelectorAll<HTMLInputElement>('input[name="categoryOperator"]');
  const presetButtons = document.querySelectorAll<HTMLButtonElement>('.preset-btn');
  const periodPresetButtons = document.querySelectorAll<HTMLButtonElement>('.period-preset-btn');

  mediaInputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.mediaType = input.value as MediaTypeParam;
      pruneSeriesIncompatibleCategories();
      syncCategoryUI();
    });
  });

  regionInputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.region = input.value as SearchRegion;
    });
  });

  operatorInputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.operator = input.value as CategoryOperatorParam;
      updateSelectionFeedback();
    });
  });

  rankingCriterionSelect.addEventListener('change', () => {
    handleCriterionChange(rankingCriterionSelect.value as RankingCriterion);
  });

  highlightSortSelect.addEventListener('change', () => {
    state.highlightSort = highlightSortSelect.value as HighlightSortParam;
  });

  periodPresetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const fromRaw = btn.dataset.yearFrom ?? '';
      const toRaw = btn.dataset.yearTo ?? '';
      yearFromInput.value = fromRaw;
      yearToInput.value = toRaw;
      state.yearFrom = fromRaw ? Number.parseInt(fromRaw, 10) : null;
      state.yearTo = toRaw ? Number.parseInt(toRaw, 10) : null;
      syncPeriodPresetHighlights();
      updateSelectionFeedback();
    });
  });

  yearFromInput.addEventListener('input', () => {
    syncYearsFromInputs();
  });

  yearToInput.addEventListener('input', () => {
    syncYearsFromInputs();
  });

  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.preset || '';
      const codes = raw
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      const hasMovieOnly = codes.some((code) => {
        const cat = state.categories.find((c) => c.code === code);
        return cat ? !cat.supportsSeries : false;
      });

      if (hasMovieOnly && state.mediaType === 'SERIES') {
        state.mediaType = 'ALL';
        const allInput = document.getElementById('mediaAll') as HTMLInputElement | null;
        if (allInput) allInput.checked = true;
      }

      state.selectedCategories = new Set(codes);
      syncCategoryUI();
    });
  });

  clearCategoriesBtn.addEventListener('click', () => {
    state.selectedCategories.clear();
    syncCategoryUI();
  });

  compareBtn.addEventListener('click', () => {
    void handleCompare();
  });

  function handleCriterionChange(nextCriterion: RankingCriterion): void {
    state.rankingCriterion = nextCriterion;
    rankingCriterionSelect.value = nextCriterion;
    // Reset inspected streaming so the new criterion's winner is spotlighted by default
    state.inspectedStreaming = null;

    if (state.lastResults && !state.isSearching) {
      renderDashboardFromState();
    }
  }

  function handleInspectStreaming(streamingName: string): void {
    state.inspectedStreaming = streamingName;
    if (state.lastResults && !state.isSearching) {
      renderDashboardFromState();
    }
  }

  function renderDashboardFromState(): void {
    if (!state.lastResults) return;
    const { activeStreaming } = renderComparisonDashboard(
      resultsSummary,
      resultsDashboard,
      state.lastResults,
      state.rankingCriterion,
      state.inspectedStreaming,
      {
        onSelectCriterion: handleCriterionChange,
        onInspectStreaming: handleInspectStreaming,
      }
    );
    state.inspectedStreaming = activeStreaming;
  }

  function pruneSeriesIncompatibleCategories(): void {
    if (state.mediaType !== 'SERIES') return;
    const allowed = new Set<string>();
    state.selectedCategories.forEach((code) => {
      const cat = state.categories.find((c) => c.code === code);
      if (!cat || cat.supportsSeries) {
        allowed.add(code);
      }
    });
    state.selectedCategories = allowed;
  }

  function syncPresetHighlights(): void {
    presetButtons.forEach((btn) => {
      const codes = (btn.dataset.preset || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      const isExactMatch =
        codes.length > 0 &&
        codes.length === state.selectedCategories.size &&
        codes.every((code) => state.selectedCategories.has(code));
      btn.classList.toggle('active', isExactMatch);
      btn.setAttribute('aria-pressed', String(isExactMatch));
    });
  }

  function syncCategoryUI(): void {
    renderCategoryChips(
      categoriesContainer,
      state.categories,
      state.selectedCategories,
      state.mediaType,
      toggleCategory
    );
    syncPresetHighlights();
    updateSelectionFeedback();
  }

  function toggleCategory(code: string): void {
    if (state.selectedCategories.has(code)) {
      state.selectedCategories.delete(code);
    } else {
      state.selectedCategories.add(code);
    }
    syncCategoryUI();
  }

  function parseYearInput(raw: string): { valid: boolean; value: number | null } {
    const trimmed = raw.trim();
    if (trimmed === '') {
      return { valid: true, value: null };
    }
    if (!/^\d{4}$/.test(trimmed)) {
      return { valid: false, value: null };
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (parsed < MIN_VALID_YEAR || parsed > MAX_VALID_YEAR) {
      return { valid: false, value: null };
    }
    return { valid: true, value: parsed };
  }

  function syncPeriodPresetHighlights(): void {
    const fromRaw = yearFromInput.value.trim();
    const toRaw = yearToInput.value.trim();

    periodPresetButtons.forEach((btn) => {
      const btnFrom = (btn.dataset.yearFrom ?? '').trim();
      const btnTo = (btn.dataset.yearTo ?? '').trim();
      const isMatch = fromRaw === btnFrom && toRaw === btnTo;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
    });
  }

  function syncYearsFromInputs(): void {
    const parsedFrom = parseYearInput(yearFromInput.value);
    const parsedTo = parseYearInput(yearToInput.value);
    state.yearFrom = parsedFrom.value;
    state.yearTo = parsedTo.value;
    syncPeriodPresetHighlights();
    updateSelectionFeedback();
  }

  function getYearValidationError(): string | null {
    const parsedFrom = parseYearInput(yearFromInput.value);
    const parsedTo = parseYearInput(yearToInput.value);

    const hasOrderError =
      parsedFrom.valid &&
      parsedTo.valid &&
      parsedFrom.value !== null &&
      parsedTo.value !== null &&
      parsedFrom.value > parsedTo.value;

    yearFromInput.classList.toggle('is-invalid', !parsedFrom.valid || hasOrderError);
    yearToInput.classList.toggle('is-invalid', !parsedTo.valid || hasOrderError);

    if (!parsedFrom.valid || !parsedTo.valid) {
      return `Informe anos válidos com 4 dígitos entre ${MIN_VALID_YEAR} e ${MAX_VALID_YEAR}.`;
    }
    if (hasOrderError) {
      return 'O ano inicial ("De") não pode ser maior que o ano final ("Até").';
    }
    return null;
  }

  function updateSelectionFeedback(): void {
    const count = state.selectedCategories.size;
    selectedCountBadge.textContent =
      count === 1 ? '1 selecionada' : `${count} selecionadas`;

    const yearError = getYearValidationError();
    const hasCategories = state.categories.length > 0;
    compareBtn.disabled =
      state.isSearching || count === 0 || !hasCategories || yearError !== null;

    validationHint.classList.remove('ready', 'error');

    if (yearError) {
      validationHint.textContent = yearError;
      validationHint.classList.add('error');
      return;
    }

    if (count === 0) {
      validationHint.textContent =
        'Selecione pelo menos 1 categoria para iniciar a comparação.';
    } else {
      const selectedNames = state.categories
        .filter((c) => state.selectedCategories.has(c.code))
        .map((c) => c.name);
      const joiner = state.operator === 'AND' ? ' + ' : ' / ';
      const operatorLabel = state.operator === 'AND' ? 'E' : 'OU';
      const modeSuffix = count > 1 ? ` (${operatorLabel})` : '';
      const periodLabel = formatYearRangeLabel(state.yearFrom, state.yearTo);
      const periodSuffix = periodLabel ? ` • ${periodLabel}` : '';
      validationHint.textContent = `Pronto para comparar: ${selectedNames.join(joiner)}${modeSuffix}${periodSuffix}`;
      validationHint.classList.add('ready');
    }
  }

  async function loadCategories(): Promise<void> {
    if (activeCategoriesController) {
      activeCategoriesController.abort();
    }
    activeCategoriesController = new AbortController();

    state.isLoadingCategories = true;
    categoriesErrorMsg.classList.add('hidden');
    categoriesContainer.innerHTML =
      '<p class="categories-loading">Carregando categorias da API...</p>';

    try {
      const categories = await fetchAvailableCategories(
        activeCategoriesController.signal
      );
      state.categories = categories;
      pruneSeriesIncompatibleCategories();
      syncCategoryUI();
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;

      state.categories = [];
      categoriesContainer.innerHTML = '';
      const detail =
        err instanceof CineScopeApiError
          ? err.message
          : 'Não foi possível carregar as categorias da API. Tente novamente em instantes.';

      categoriesErrorMsg.textContent = detail;
      categoriesErrorMsg.classList.remove('hidden');
      updateSelectionFeedback();
    } finally {
      state.isLoadingCategories = false;
    }
  }

  async function handleCompare(): Promise<void> {
    if (state.selectedCategories.size === 0 || getYearValidationError() !== null) {
      updateSelectionFeedback();
      return;
    }

    if (activeSearchController) {
      activeSearchController.abort();
    }
    activeSearchController = new AbortController();

    state.isSearching = true;
    compareBtn.disabled = true;
    compareBtn.textContent = 'Comparando...';

    resultsSection.classList.remove('hidden');
    resultsSummary.innerHTML = '';
    renderLoadingState(resultsDashboard);
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

    try {
      const data = await fetchStreamingComparison(
        {
          categories: Array.from(state.selectedCategories),
          operator: state.operator,
          region: state.region,
          mediaType: state.mediaType,
          sortBy: state.highlightSort,
          yearFrom: state.yearFrom,
          yearTo: state.yearTo,
        },
        activeSearchController.signal
      );

      state.lastResults = data;
      state.inspectedStreaming = null;
      renderDashboardFromState();
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;

      state.lastResults = null;
      if (err instanceof CineScopeApiError) {
        renderErrorState(resultsDashboard, err.message, err.errorCode);
      } else {
        renderErrorState(
          resultsDashboard,
          'Erro de rede ao consultar a API do CineScope. Verifique sua conexão e tente novamente.'
        );
      }
    } finally {
      state.isSearching = false;
      compareBtn.textContent = 'Comparar Streamings';
      updateSelectionFeedback();
    }
  }

  void loadCategories();
});
