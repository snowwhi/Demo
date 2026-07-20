import { Provider } from "react-redux";
import { useEffect, type ReactNode } from "react";
import { store, useAppSelector } from "@/store";
import { Toaster } from "sonner";

function ThemeApplier({ children }: { children: ReactNode }) {
  const theme = useAppSelector(s => s.theme.theme);
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  return <>{children}</>;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <Provider store={store}>
      <ThemeApplier>{children}</ThemeApplier>
      <Toaster position="top-right" richColors closeButton />
    </Provider>
  );
}
