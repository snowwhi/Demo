import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AttendanceSession } from "./types";
import { MOCK_SESSIONS } from "@/lib/mockData";

interface State {
  sessions: AttendanceSession[];
  currentIdle: boolean;
  currentActiveMinutes: number;
}

const slice = createSlice({
  name: "activity",
  initialState: { sessions: MOCK_SESSIONS, currentIdle: false, currentActiveMinutes: 0 } as State,
  reducers: {
    setIdle(state, action: PayloadAction<boolean>) { state.currentIdle = action.payload; },
    tickActive(state) { state.currentActiveMinutes += 1; },
  },
});

export const { setIdle, tickActive } = slice.actions;
export default slice.reducer;
