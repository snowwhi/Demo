import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit";
import type { Employee, Role } from "./types";
import { api, ApiError } from "../lib/api";

interface AuthState {
  user: Employee | null;
  role: Role | null;
  sessionId: string | null;
  loginTime: string | null;
  loading: boolean;
  error: string | null;
  sessionConflict: boolean;
}

const stored = typeof window !== "undefined" ? localStorage.getItem("lms_auth") : null;
const initial: AuthState = stored
  ? { ...JSON.parse(stored), loading: false, error: null, sessionConflict: false }
  : { user: null, role: null, sessionId: null, loginTime: null, loading: false, error: null, sessionConflict: false };

const persist = (s: AuthState) => {
  if (typeof window !== "undefined") {
    localStorage.setItem(
      "lms_auth",
      JSON.stringify({ user: s.user, role: s.role, sessionId: s.sessionId, loginTime: s.loginTime })
    );
  }
};

const persistToken = (token: string | null) => {
  if (typeof window !== "undefined") {
    if (token) localStorage.setItem("lms_token", token);
    else localStorage.removeItem("lms_token");
  }
};

export const loginEmployee = createAsyncThunk(
  "auth/loginEmployee",
  async ({ email, password, forceLogin }: { email: string; password: string; forceLogin?: boolean }, { rejectWithValue }) => {
    try {
      const response = await api.auth.employeeLogin(email, password, forceLogin);
      persistToken(response.token);
      return response;
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409) {
        return rejectWithValue({ conflict: true, message: err.message });
      }
      return rejectWithValue(err.message || "Login failed");
    }
  }
);

export const loginAdmin = createAsyncThunk(
  "auth/loginAdmin",
  async ({ email, password }: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const response = await api.auth.adminLogin(email, password);
      persistToken(response.token);
      return response;
    } catch (err: any) {
      return rejectWithValue(err.message || "Admin login failed");
    }
  }
);

export const logoutUser = createAsyncThunk(
  "auth/logout",
  async (_, { rejectWithValue }) => {
    try {
      await api.auth.logout();
      persistToken(null);
    } catch (err: any) {
      persistToken(null);
      return rejectWithValue(err.message || "Logout failed");
    }
  }
);

const slice = createSlice({
  name: "auth",
  initialState: initial,
  reducers: {
    clearError(state) {
      state.error = null;
      state.sessionConflict = false;
    },
    updateProfile(state, action: PayloadAction<Partial<Employee>>) {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
        persist(state);
      }
    },
    forceLogout(state) {
        state.user = null;
        state.role = null;
        state.sessionId = null;
        state.loginTime = null;
        persistToken(null);
        persist(state);
    }
  },
  extraReducers: (builder) => {
    // Employee Login
    builder.addCase(loginEmployee.pending, (state) => {
      state.loading = true;
      state.error = null;
      state.sessionConflict = false;
    });
    builder.addCase(loginEmployee.fulfilled, (state, action) => {
      state.loading = false;
      state.user = action.payload.employee;
      state.role = action.payload.employee.role;
      state.sessionId = action.payload.sessionId;
      state.loginTime = new Date().toISOString();
      persist(state);
    });
    builder.addCase(loginEmployee.rejected, (state, action) => {
      state.loading = false;
      const payload = action.payload as any;
      if (payload?.conflict) {
        state.sessionConflict = true;
        state.error = payload.message;
      } else {
        state.error = (action.payload as string) || action.error.message || "Login failed";
      }
    });

    // Admin Login
    builder.addCase(loginAdmin.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(loginAdmin.fulfilled, (state, action) => {
      state.loading = false;
      state.user = action.payload.employee;
      state.role = "admin";
      state.sessionId = action.payload.sessionId;
      state.loginTime = new Date().toISOString();
      persist(state);
    });
    builder.addCase(loginAdmin.rejected, (state, action) => {
      state.loading = false;
      state.error = (action.payload as string) || action.error.message || "Login failed";
    });

    // Logout
    builder.addCase(logoutUser.fulfilled, (state) => {
      state.user = null;
      state.role = null;
      state.sessionId = null;
      state.loginTime = null;
      persist(state);
    });
    builder.addCase(logoutUser.rejected, (state) => {
      state.user = null;
      state.role = null;
      state.sessionId = null;
      state.loginTime = null;
      persist(state);
    });
  },
});

export const { clearError, updateProfile, forceLogout } = slice.actions;
export default slice.reducer;