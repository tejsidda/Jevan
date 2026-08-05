import { create } from 'zustand';
import { Product } from '@/data/products';
import { fetchAllProducts, fetchRecommendations, postTelemetry, deriveCategories } from '@/lib/api';

const generateId = () => Math.random().toString(36).substring(2, 15);

export type TelemetryEvent = {
  session_id: string;
  user_id: string;
  product_id?: string;
  category?: string;
  event_type: 'view_item' | 'add_to_cart' | 'category_switch';
  dwell_time_ms?: number;
  timestamp: number;
};

interface AppState {
  sessionId: string;
  userId: string;

  allProducts: Product[];
  categories: string[];
  catalogLoaded: boolean;
  catalogError: boolean;
  loadCatalog: () => Promise<void>;

  searchQuery: string;
  selectedCategory: string;
  isGridLoading: boolean;
  gridProducts: Product[];
  setSearchQuery: (query: string) => void;
  setSelectedCategory: (category: string) => void;
  applyGridFilters: () => void;

  cart: Product[];
  addToCart: (product: Product) => void;

  hasInteracted: boolean;
  isRailLoading: boolean;
  railError: boolean;
  recommendations: Product[];
  logEvent: (event: Omit<TelemetryEvent, 'session_id' | 'user_id' | 'timestamp'>) => void;
  updateRecommendations: () => Promise<void>;
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

function filterProducts(
  products: Product[],
  searchQuery: string,
  selectedCategory: string
): Product[] {
  return products.filter((p) => {
    const matchesSearch =
      !searchQuery ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.brand.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });
}

export const useStore = create<AppState>((set, get) => ({
  sessionId: generateId(),
  userId: `usr_${generateId()}`,

  allProducts: [],
  categories: [],
  catalogLoaded: false,
  catalogError: false,

  loadCatalog: async () => {
    if (get().catalogLoaded) return;

    set({ isGridLoading: true, catalogError: false });
    try {
      const allProducts = await fetchAllProducts();
      set({
        allProducts,
        categories: deriveCategories(allProducts),
        catalogLoaded: true,
        isGridLoading: false,
      });
      get().applyGridFilters();
    } catch {
      set({ catalogError: true, isGridLoading: false });
    }
  },

  searchQuery: '',
  selectedCategory: 'All',
  isGridLoading: false,
  gridProducts: [],

  setSearchQuery: (searchQuery) => {
    set({ searchQuery });
    get().applyGridFilters();
  },

  setSelectedCategory: (selectedCategory) => {
    set({ selectedCategory });
    if (selectedCategory !== 'All') {
      get().logEvent({ event_type: 'category_switch', category: selectedCategory });
    }
    get().applyGridFilters();
  },

  applyGridFilters: () => {
    const { allProducts, searchQuery, selectedCategory } = get();
    set({ gridProducts: filterProducts(allProducts, searchQuery, selectedCategory) });
  },

  cart: [],
  addToCart: (product) => {
    set((state) => ({ cart: [...state.cart, product] }));
    get().logEvent({
      event_type: 'add_to_cart',
      product_id: product.id,
      category: product.category,
    });
  },

  hasInteracted: false,
  isRailLoading: false,
  railError: false,
  recommendations: [],

  logEvent: (eventPayload) => {
    const state = get();
    const event: TelemetryEvent = {
      ...eventPayload,
      session_id: state.sessionId,
      user_id: state.userId,
      timestamp: Date.now(),
    };

    set({ hasInteracted: true });

    postTelemetry({
      session_id: event.session_id,
      user_id: event.user_id,
      product_id: event.product_id,
      category: event.category,
      event_type: event.event_type,
      dwell_time_ms: event.dwell_time_ms,
    }).catch(() => {
      // Telemetry is best-effort; ranking still degrades gracefully.
    });

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      get().updateRecommendations();
    }, 1500);
  },

  updateRecommendations: async () => {
    const { sessionId, userId } = get();
    set({ isRailLoading: true, railError: false });

    try {
      const { products, error } = await fetchRecommendations(sessionId, userId, 12);
      set({
        recommendations: products,
        isRailLoading: false,
        railError: error,
      });
    } catch {
      set({ railError: true, isRailLoading: false });
    }
  },
}));
