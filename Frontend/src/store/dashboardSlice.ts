import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import type { DashboardStats, LeadsByEmployee, Lead } from "./types";
import { api } from "../lib/api";

interface DashboardState {
  stats: DashboardStats | null;
  leadsByStatus: any[];
  leadsByEmployee: LeadsByEmployee[];
  unreviewedHotCount: number;
  upcomingMeetings: Lead[];
  loading: boolean;
  error: string | null;
}

const initial: DashboardState = {
  stats: null,
  leadsByStatus: [],
  leadsByEmployee: [],
  unreviewedHotCount: 0,
  upcomingMeetings: [],
  loading: false,
  error: null,
};

export const fetchDashboardStats = createAsyncThunk(
  "dashboard/fetchDashboardStats",
  async ({ dateFrom, dateTo }: { dateFrom?: string; dateTo?: string } = {}, { rejectWithValue }) => {
    try {
      return await api.dashboard.getStats(dateFrom, dateTo);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch dashboard stats");
    }
  }
);

export const fetchLeadsByStatus = createAsyncThunk(
  "dashboard/fetchLeadsByStatus",
  async ({ dateFrom, dateTo }: { dateFrom?: string; dateTo?: string } = {}, { rejectWithValue }) => {
    try {
      // api.ts's request() already unwraps the backend's { success, data } envelope,
      // so this resolves directly to the array — no further .data access needed.
      return await api.dashboard.getLeadsByStatus(dateFrom, dateTo);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch leads by status");
    }
  }
);

export const fetchLeadsByEmployee = createAsyncThunk(
  "dashboard/fetchLeadsByEmployee",
  async ({ dateFrom, dateTo }: { dateFrom?: string; dateTo?: string } = {}, { rejectWithValue }) => {
    try {
      return await api.dashboard.getLeadsByEmployee(dateFrom, dateTo);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch leads by employee");
    }
  }
);

export const fetchUnreviewedHotCount = createAsyncThunk(
  "dashboard/fetchUnreviewedHotCount",
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.leads.getUnreviewedHotCount();
      return res.count;
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch unreviewed hot count");
    }
  }
);

export const fetchUpcomingMeetings = createAsyncThunk(
  "dashboard/fetchUpcomingMeetings",
  async (_, { rejectWithValue }) => {
    try {
      // Backend's getUpcomingMeetings sends data as a plain Lead[], not { leads: [...] }.
      return await api.leads.getUpcomingMeetings();
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch upcoming meetings");
    }
  }
);

const slice = createSlice({
  name: "dashboard",
  initialState: initial,
  reducers: {
    clearError(state) {
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    // fetchDashboardStats
    builder.addCase(fetchDashboardStats.pending, (state) => { state.loading = true; state.error = null; });
    builder.addCase(fetchDashboardStats.fulfilled, (state, action) => { state.loading = false; state.stats = action.payload; });
    builder.addCase(fetchDashboardStats.rejected, (state, action) => { state.loading = false; state.error = action.payload as string; });

    // fetchLeadsByStatus
    builder.addCase(fetchLeadsByStatus.fulfilled, (state, action) => { state.leadsByStatus = action.payload; });
    // fetchLeadsByEmployee
    builder.addCase(fetchLeadsByEmployee.fulfilled, (state, action) => { state.leadsByEmployee = action.payload; });
    // fetchUnreviewedHotCount
    builder.addCase(fetchUnreviewedHotCount.fulfilled, (state, action) => { state.unreviewedHotCount = action.payload; });
    // fetchUpcomingMeetings
    builder.addCase(fetchUpcomingMeetings.fulfilled, (state, action) => { state.upcomingMeetings = action.payload; });
  },
});

export const { clearError } = slice.actions;
export default slice.reducer;