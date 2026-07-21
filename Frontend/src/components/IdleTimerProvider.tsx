import { useEffect, useRef } from "react";
import { useIdleTimer } from "react-idle-timer";
import { useAppDispatch, useAppSelector } from "@/store";
import { api } from "@/lib/api";
import { forceLogout } from "@/store/authSlice";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

export function IdleTimerProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector(s => s.auth.user);
  const isEmployee = user?.role === "employee";
  const intervalRef = useRef<number | NodeJS.Timeout | null>(null);

  const onIdle = async () => {
    if (!isEmployee) return;
    try {
      await api.activity.log("idle");
    } catch (e) {
      // ignore
    }
  };

  const onActive = async () => {
    if (!isEmployee) return;
    try {
      await api.activity.log("active");
    } catch (e) {
      // ignore
    }
  };

  useIdleTimer({
    onIdle,
    onActive,
    timeout: 1000 * 60 * 5, // 5 minutes
    throttle: 500
  });

  // Heartbeat
  useEffect(() => {
    if (!isEmployee) return;

    const heartbeat = async () => {
      try {
        await api.auth.heartbeat();
      } catch (err: any) {
        if (err.status === 401 || err.status === 403) {
          if (intervalRef.current) clearInterval(intervalRef.current as NodeJS.Timeout);
          toast.error("Session expired or logged out from another device");
          dispatch(forceLogout());
          navigate({ to: "/login" });
        }
      }
    };

    heartbeat(); // Initial call
    intervalRef.current = setInterval(heartbeat, 1000 * 60 * 2); // Every 2 minutes

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current as NodeJS.Timeout);
    };
  }, [isEmployee, dispatch, navigate]);

  return <>{children}</>;
}
