import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchProducts = createAsyncThunk(
  'product/fetchProducts',
  async (params, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/products', { params });
      if (!Array.isArray(data.products)) {
        throw new Error('The product API returned an invalid response.');
      }
      return data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
          error.message ||
          'Failed to fetch products',
      );
    }
  },
);

export const fetchProduct = createAsyncThunk(
  'product/fetchProduct',
  async (productId, { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/products/${productId}`);
      return data.product;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Product not found',
      );
    }
  },
);

export const fetchFeatured = createAsyncThunk(
  'product/fetchFeatured',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/products', {
        params: { isFeatured: true, limit: 8 },
      });
      if (!Array.isArray(data.products)) {
        throw new Error('The product API returned an invalid response.');
      }
      return data.products;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  },
);

export const fetchCategories = createAsyncThunk(
  'product/fetchCategories',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/products/categories');
      if (!Array.isArray(data.categories)) {
        throw new Error(
          'The product categories API returned an invalid response.',
        );
      }
      return data.categories;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  },
);

const initialState = {
  products: [],
  featured: [],
  currentProduct: null,
  categories: [],
  loading: false,
  productsLoading: false,
  featuredLoading: false,
  error: null,
  pages: 1,
  page: 1,
  total: 0,
  productsRequestId: null,
  featuredRequestId: null,
};

const productSlice = createSlice({
  name: 'product',
  initialState,
  reducers: {
    clearProductError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state, action) => {
        state.productsLoading = true;
        state.productsRequestId = action.meta.requestId;
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        if (state.productsRequestId !== action.meta.requestId) return;
        state.productsLoading = false;
        state.productsRequestId = null;
        state.products = action.payload.products;
        state.pages = action.payload.pages;
        state.page = action.payload.page;
        state.total = action.payload.total;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        if (state.productsRequestId !== action.meta.requestId) return;
        state.productsLoading = false;
        state.productsRequestId = null;
        state.products = [];
        state.pages = 1;
        state.page = 1;
        state.total = 0;
        state.error = action.payload || action.error.message;
      })
      .addCase(fetchProduct.pending, (state) => {
        state.loading = true;
        state.currentProduct = null;
      })
      .addCase(fetchProduct.fulfilled, (state, action) => {
        state.loading = false;
        state.currentProduct = action.payload;
      })
      .addCase(fetchFeatured.pending, (state, action) => {
        state.featuredLoading = true;
        state.featuredRequestId = action.meta.requestId;
        state.error = null;
      })
      .addCase(fetchFeatured.fulfilled, (state, action) => {
        if (state.featuredRequestId !== action.meta.requestId) return;
        state.featuredLoading = false;
        state.featuredRequestId = null;
        state.featured = action.payload;
      })
      .addCase(fetchFeatured.rejected, (state, action) => {
        if (state.featuredRequestId !== action.meta.requestId) return;
        state.featuredLoading = false;
        state.featuredRequestId = null;
        state.featured = [];
        state.error = action.payload || action.error.message;
      })
      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.categories = action.payload;
      });
  },
});

export const { clearProductError } = productSlice.actions;
export default productSlice.reducer;
