import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

type Theme = "light" | "dark";
const stored = typeof window !== "undefined" ? (localStorage.getItem("lms_theme") as Theme | null) : null;

const slice = createSlice({
  name: "theme",
  initialState: { theme: (stored ?? "light") as Theme },
  reducers: {
    setTheme(state, action: PayloadAction<Theme>) {
      state.theme = action.payload;
      if (typeof window !== "undefined") localStorage.setItem("lms_theme", action.payload);
    },
    toggleTheme(state) {
      state.theme = state.theme === "light" ? "dark" : "light";
      if (typeof window !== "undefined") localStorage.setItem("lms_theme", state.theme);
    },
  },
});

export const { setTheme, toggleTheme } = slice.actions;
export default slice.reducer;
