import { createSlice } from '@reduxjs/toolkit';

export const MAX_COMPARE_PRODUCTS = 4;
const STORAGE_KEY = 'shopnova.compare.ids';

function getInitialIds() {
  try {
    const savedIds = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(savedIds)
      ? [...new Set(savedIds.filter((id) => typeof id === 'string'))].slice(
          0,
          MAX_COMPARE_PRODUCTS,
        )
      : [];
  } catch {
    return [];
  }
}

const compareSlice = createSlice({
  name: 'compare',
  initialState: { ids: getInitialIds() },
  reducers: {
    toggleCompare(state, action) {
      const id = String(action.payload);
      const existingIndex = state.ids.indexOf(id);
      if (existingIndex >= 0) {
        state.ids.splice(existingIndex, 1);
      } else if (state.ids.length < MAX_COMPARE_PRODUCTS) {
        state.ids.push(id);
      }
    },
    clearCompare(state) {
      state.ids = [];
    },
  },
});

export const { toggleCompare, clearCompare } = compareSlice.actions;
export { STORAGE_KEY as COMPARE_STORAGE_KEY };
export default compareSlice.reducer;
