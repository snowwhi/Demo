import { configureStore } from "@reduxjs/toolkit";
import { useDispatch, useSelector, type TypedUseSelectorHook } from "react-redux";
import auth from "./authSlice";
import leads from "./leadsSlice";
import employees from "./employeesSlice";
import theme from "./themeSlice";
import activity from "./activitySlice";
import dashboard from "./dashboardSlice";

export const store = configureStore({
  reducer: { auth, leads, employees, theme, activity, dashboard },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
