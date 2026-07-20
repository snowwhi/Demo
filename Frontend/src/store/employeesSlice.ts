import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Employee } from "./types";
import { MOCK_EMPLOYEES } from "@/lib/mockData";

interface State { items: Employee[]; }
const slice = createSlice({
  name: "employees",
  initialState: { items: MOCK_EMPLOYEES } as State,
  reducers: {
    addEmployee(state, action: PayloadAction<Employee>) { state.items.push(action.payload); },
    updateEmployee(state, action: PayloadAction<{ id: string; changes: Partial<Employee> }>) {
      const e = state.items.find(x => x.id === action.payload.id);
      if (e) Object.assign(e, action.payload.changes);
    },
    deactivate(state, action: PayloadAction<string>) {
      const e = state.items.find(x => x.id === action.payload);
      if (e) e.status = "inactive";
    },
    activate(state, action: PayloadAction<string>) {
      const e = state.items.find(x => x.id === action.payload);
      if (e) e.status = "active";
    },
  },
});

export const { addEmployee, updateEmployee, deactivate, activate } = slice.actions;
export default slice.reducer;
