import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit";
import type { Employee } from "./types";
import { api } from "../lib/api";

interface EmployeesState {
  items: Employee[];
  loading: boolean;
  error: string | null;
}

const initial: EmployeesState = {
  items: [],
  loading: false,
  error: null,
};

export const fetchEmployees = createAsyncThunk(
  "employees/fetchEmployees",
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.employees.getAll();
      return res.employees;
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to fetch employees");
    }
  }
);

export const createEmployee = createAsyncThunk(
  "employees/createEmployee",
  async (data: Partial<Employee> & { password?: string }, { rejectWithValue }) => {
    try {
      return await api.employees.create(data);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to create employee");
    }
  }
);

export const updateEmployee = createAsyncThunk(
  "employees/updateEmployee",
  async ({ id, data }: { id: string; data: Partial<Employee> & { password?: string } }, { rejectWithValue }) => {
    try {
      return await api.employees.update(id, data);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to update employee");
    }
  }
);

export const updateEmployeeStatus = createAsyncThunk(
  "employees/updateEmployeeStatus",
  async ({ id, status }: { id: string; status: "active" | "inactive" }, { rejectWithValue }) => {
    try {
      return await api.employees.updateStatus(id, status);
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to update employee status");
    }
  }
);

export const forceLogoutEmployee = createAsyncThunk(
  "employees/forceLogoutEmployee",
  async (id: string, { rejectWithValue }) => {
    try {
      await api.employees.forceLogout(id);
      return id;
    } catch (err: any) {
      return rejectWithValue(err.message || "Failed to force logout employee");
    }
  }
);

const slice = createSlice({
  name: "employees",
  initialState: initial,
  reducers: {
    clearError(state) {
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    // fetchEmployees
    builder.addCase(fetchEmployees.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchEmployees.fulfilled, (state, action) => {
      state.loading = false;
      state.items = action.payload;
    });
    builder.addCase(fetchEmployees.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // createEmployee
    builder.addCase(createEmployee.fulfilled, (state, action) => {
      state.items.push(action.payload);
    });

    // updateEmployee
    builder.addCase(updateEmployee.fulfilled, (state, action) => {
      const index = state.items.findIndex(e => e.id === action.payload.id);
      if (index !== -1) {
        state.items[index] = action.payload;
      }
    });

    // updateEmployeeStatus
    builder.addCase(updateEmployeeStatus.fulfilled, (state, action) => {
      const index = state.items.findIndex(e => e.id === action.payload.id);
      if (index !== -1) {
        state.items[index] = action.payload;
      }
    });
  },
});

export const { clearError } = slice.actions;
export default slice.reducer;
