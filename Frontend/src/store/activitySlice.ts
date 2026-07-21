import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import type { AttendanceSession, ActivityLog } from "./types";
import { api } from "../lib/api";

interface ActivityState {
  sessions: AttendanceSession[];
  selectedTimeline: ActivityLog[];
  loading: boolean;
  error: string | null;
}

const initial: ActivityState = {
  sessions: [],
  selectedTimeline: [],
  loading: false,
  error: null,
};

export const fetchAttendanceSessions = createAsyncThunk(
  "activity/fetchAttendanceSessions",
  async ({ employeeId, dateFrom, dateTo }: { employeeId: string; dateFrom?: string; dateTo?: string }, { rejectWithValue }) => {
    try {
      const res = await api.attendance.getByEmployee(employeeId, dateFrom, dateTo);
      return res.sessions;
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch attendance sessions");
    }
  }
);

export const fetchSessionTimeline = createAsyncThunk(
  "activity/fetchSessionTimeline",
  async (sessionId: string, { rejectWithValue }) => {
    try {
      const res = await api.activity.getTimeline(sessionId);
      return res.timeline;
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch session timeline");
    }
  }
);

const slice = createSlice({
  name: "activity",
  initialState: initial,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearTimeline(state) {
      state.selectedTimeline = [];
    }
  },
  extraReducers: (builder) => {
    // fetchAttendanceSessions
    builder.addCase(fetchAttendanceSessions.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchAttendanceSessions.fulfilled, (state, action) => {
      state.loading = false;
      state.sessions = action.payload;
    });
    builder.addCase(fetchAttendanceSessions.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // fetchSessionTimeline
    builder.addCase(fetchSessionTimeline.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchSessionTimeline.fulfilled, (state, action) => {
      state.loading = false;
      state.selectedTimeline = action.payload;
    });
    builder.addCase(fetchSessionTimeline.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });
  },
});

export const { clearError, clearTimeline } = slice.actions;
export default slice.reducer;
