import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '../../services/api';
import toast from 'react-hot-toast';

const TOKEN_KEY = 'token';

function extractErrorMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

export const register = createAsyncThunk(
  'auth/register',
  async (userData, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/register', userData);
      localStorage.setItem(TOKEN_KEY, data.token);
      toast.success('Account created successfully.');
      return data.user;
    } catch (error) {
      const message = extractErrorMessage(error, 'Registration failed.');
      toast.error(message);
      return rejectWithValue(message);
    }
  },
);

export const login = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/login', credentials);
      if (data.mfaRequired) return data;
      localStorage.setItem(TOKEN_KEY, data.token);
      toast.success(`Welcome back, ${data.user.name}!`);
      return data.user;
    } catch (error) {
      const message = extractErrorMessage(error, 'Login failed.');
      toast.error(message);
      return rejectWithValue(message);
    }
  },
);

export const verifyEmailOtp = createAsyncThunk(
  'auth/verifyEmailOtp',
  async ({ email, code, purpose }, { rejectWithValue }) => {
    try {
      const endpoint =
        purpose === 'mfa' ? '/auth/mfa/email/verify' : '/auth/email-otp/verify';
      const { data } = await api.post(endpoint, { email, code });
      localStorage.setItem(TOKEN_KEY, data.token);
      toast.success(`Welcome back, ${data.user.name}!`);
      return data.user;
    } catch (error) {
      const message = extractErrorMessage(error, 'Verification failed.');
      toast.error(message);
      return rejectWithValue(message);
    }
  },
);

export const googleLogin = createAsyncThunk(
  'auth/googleLogin',
  async ({ credential }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/google', { credential });
      if (data.mfaRequired) return data;
      localStorage.setItem(TOKEN_KEY, data.token);
      toast.success(`Welcome back, ${data.user.name}!`);
      return data.user;
    } catch (error) {
      const message = extractErrorMessage(error, 'Google sign-in failed.');
      toast.error(message);
      return rejectWithValue(message);
    }
  },
);

export const loadUser = createAsyncThunk(
  'auth/loadUser',
  async (_, { rejectWithValue }) => {
    if (!localStorage.getItem(TOKEN_KEY)) return null;

    try {
      const { data } = await api.get('/auth/profile');
      return data.user;
    } catch (error) {
      if (error.response?.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
      }
      return rejectWithValue(
        extractErrorMessage(error, 'Unable to restore your session.'),
      );
    }
  },
);

export const updateProfile = createAsyncThunk(
  'auth/updateProfile',
  async (userData, { rejectWithValue }) => {
    try {
      const { data } = await api.put('/auth/profile', userData);
      toast.success('Profile updated successfully');
      return data.user;
    } catch (error) {
      const message = extractErrorMessage(error, 'Failed to update profile');
      toast.error(message);
      return rejectWithValue(message);
    }
  },
);

const initialState = {
  user: null,
  isAuthenticated: false,
  loading: true,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action) {
      state.user = action.payload;
    },
    logout(state) {
      localStorage.removeItem(TOKEN_KEY);
      state.user = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.error = null;
    },
    clearError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(register.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        if (!action.payload.mfaRequired) {
          state.user = action.payload;
          state.isAuthenticated = true;
        }
        state.error = null;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(verifyEmailOtp.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(verifyEmailOtp.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(verifyEmailOtp.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(googleLogin.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(googleLogin.fulfilled, (state, action) => {
        state.loading = false;
        if (!action.payload.mfaRequired) {
          state.user = action.payload;
          state.isAuthenticated = true;
        }
        state.error = null;
      })
      .addCase(googleLogin.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(loadUser.pending, (state) => {
        state.loading = true;
      })
      .addCase(loadUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isAuthenticated = Boolean(action.payload);
        state.error = null;
      })
      .addCase(loadUser.rejected, (state, action) => {
        state.loading = false;
        state.user = null;
        state.isAuthenticated = false;
        state.error = action.payload;
      })
      .addCase(updateProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { logout, clearError, setUser } = authSlice.actions;
export default authSlice.reducer;
