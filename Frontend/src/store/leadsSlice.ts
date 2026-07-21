import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit";
import type { Lead, LeadStatus } from "./types";
import { api } from "../lib/api";

interface LeadsState {
  items: Lead[];
  loading: boolean;
  error: string | null;
}

const initial: LeadsState = {
  items: [],
  loading: false,
  error: null,
};

export const fetchMyLeads = createAsyncThunk(
  "leads/fetchMyLeads",
  async (filters: Record<string, any> | undefined, { rejectWithValue }) => {
    try {
      return await api.leads.getMine(filters);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch leads");
    }
  }
);

export const fetchAllLeads = createAsyncThunk(
  "leads/fetchAllLeads",
  async (filters: Record<string, any> | undefined, { rejectWithValue }) => {
    try {
      return await api.leads.getAll(filters);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch leads");
    }
  }
);

export const createLead = createAsyncThunk(
  "leads/createLead",
  async (formData: FormData, { rejectWithValue }) => {
    try {
      return await api.leads.create(formData);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to create lead");
    }
  }
);

export const updateLead = createAsyncThunk(
  "leads/updateLead",
  async ({ id, formData }: { id: string; formData: FormData }, { rejectWithValue }) => {
    try {
      return await api.leads.update(id, formData);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to update lead");
    }
  }
);

export const updateLeadStatus = createAsyncThunk(
  "leads/updateLeadStatus",
  async ({ id, status }: { id: string; status: LeadStatus }, { rejectWithValue }) => {
    try {
      return await api.leads.updateStatus(id, status);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to update lead status");
    }
  }
);

export const scheduleMeeting = createAsyncThunk(
  "leads/scheduleMeeting",
  async ({ id, date }: { id: string; date: string }, { rejectWithValue }) => {
    try {
      return await api.leads.scheduleMeeting(id, date);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to schedule meeting");
    }
  }
);

export const reviewHotLead = createAsyncThunk(
  "leads/reviewHotLead",
  async (id: string, { rejectWithValue }) => {
    try {
      return await api.leads.reviewHot(id);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to review lead");
    }
  }
);

export const deleteLead = createAsyncThunk(
  "leads/deleteLead",
  async (id: string, { rejectWithValue }) => {
    try {
      await api.leads.delete(id);
      return id;
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to delete lead");
    }
  }
);

const slice = createSlice({
  name: "leads",
  initialState: initial,
  reducers: {
    clearError(state) {
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    // fetchMyLeads — backend returns { success, data: Lead[] } (already unwrapped to Lead[] by api.ts)
    builder.addCase(fetchMyLeads.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchMyLeads.fulfilled, (state, action) => {
      state.loading = false;
      state.items = action.payload;
    });
    builder.addCase(fetchMyLeads.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // fetchAllLeads — same shape: plain Lead[]
    builder.addCase(fetchAllLeads.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchAllLeads.fulfilled, (state, action) => {
      state.loading = false;
      state.items = action.payload;
    });
    builder.addCase(fetchAllLeads.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // createLead
    builder.addCase(createLead.fulfilled, (state, action) => {
      state.items.unshift(action.payload);
    });

    // updateLead
    builder.addCase(updateLead.fulfilled, (state, action) => {
      const index = state.items.findIndex(l => l.id === action.payload.id);
      if (index !== -1) {
        state.items[index] = action.payload;
      }
    });

    // updateLeadStatus
    builder.addCase(updateLeadStatus.fulfilled, (state, action) => {
      const index = state.items.findIndex(l => l.id === action.payload.id);
      if (index !== -1) {
        state.items[index] = action.payload;
      }
    });

    // scheduleMeeting
    builder.addCase(scheduleMeeting.fulfilled, (state, action) => {
      const index = state.items.findIndex(l => l.id === action.payload.id);
      if (index !== -1) {
        state.items[index] = action.payload;
      }
    });

    // reviewHotLead
    builder.addCase(reviewHotLead.fulfilled, (state, action) => {
      const index = state.items.findIndex(l => l.id === action.payload.id);
      if (index !== -1) {
        state.items[index] = action.payload;
      }
    });

    // deleteLead
    builder.addCase(deleteLead.fulfilled, (state, action) => {
      state.items = state.items.filter(l => l.id !== action.payload);
    });
  },
});

export const { clearError } = slice.actions;
export default slice.reducer;