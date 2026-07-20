import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Lead, LeadStatus, LeadEdit } from "./types";
import { MOCK_LEADS } from "@/lib/mockData";

interface LeadsState {
  items: Lead[];
}

const initial: LeadsState = { items: MOCK_LEADS };

const slice = createSlice({
  name: "leads",
  initialState: initial,
  reducers: {
    addLead(state, action: PayloadAction<Lead>) {
      state.items.unshift(action.payload);
    },
    updateLead(state, action: PayloadAction<{ id: string; changes: Partial<Lead>; editor?: { id: string; name: string } }>) {
      const { id, changes, editor } = action.payload;
      const lead = state.items.find(l => l.id === id);
      if (!lead) return;
      const history: LeadEdit[] = editor
        ? Object.entries(changes)
            .filter(([k]) => (lead as any)[k] !== undefined && (lead as any)[k] !== (changes as any)[k])
            .map(([k, v]) => ({
              at: new Date().toISOString(),
              by: editor.id,
              byName: editor.name,
              field: k,
              from: String((lead as any)[k] ?? ""),
              to: String(v ?? ""),
            }))
        : [];
      Object.assign(lead, changes);
      lead.updatedAt = new Date().toISOString();
      lead.editHistory.push(...history);
    },
    setStatus(state, action: PayloadAction<{ id: string; status: LeadStatus }>) {
      const lead = state.items.find(l => l.id === action.payload.id);
      if (lead) {
        lead.status = action.payload.status;
        lead.updatedAt = new Date().toISOString();
        if (action.payload.status === "hot") lead.hotReviewedByAdmin = false;
      }
    },
    markHotReviewed(state, action: PayloadAction<string>) {
      const lead = state.items.find(l => l.id === action.payload);
      if (lead) lead.hotReviewedByAdmin = true;
    },
    scheduleMeeting(state, action: PayloadAction<{ id: string; date: string | null }>) {
      const lead = state.items.find(l => l.id === action.payload.id);
      if (lead) lead.meetingDate = action.payload.date;
    },
    deleteLead(state, action: PayloadAction<string>) {
      state.items = state.items.filter(l => l.id !== action.payload);
    },
  },
});

export const { addLead, updateLead, setStatus, markHotReviewed, scheduleMeeting, deleteLead } = slice.actions;
export default slice.reducer;
