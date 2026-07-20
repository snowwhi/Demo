import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Employee, Role } from "./types";

interface AuthState {
  user: Employee | null;
  role: Role | null;
  loginTime: string | null;
}

const stored = typeof window !== "undefined" ? localStorage.getItem("lms_auth") : null;
const initial: AuthState = stored ? JSON.parse(stored) : { user: null, role: null, loginTime: null };

const persist = (s: AuthState) => {
  if (typeof window !== "undefined") localStorage.setItem("lms_auth", JSON.stringify(s));
};

const slice = createSlice({
  name: "auth",
  initialState: initial,
  reducers: {
    loginSuccess(state, action: PayloadAction<{ user: Employee }>) {
      state.user = action.payload.user;
      state.role = action.payload.user.role;
      state.loginTime = new Date().toISOString();
      persist(state);
    },
    logout(state) {
      state.user = null;
      state.role = null;
      state.loginTime = null;
      persist(state);
    },
    updateProfile(state, action: PayloadAction<Partial<Employee>>) {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
        persist(state);
      }
    },
  },
});

export const { loginSuccess, logout, updateProfile } = slice.actions;
export default slice.reducer;
