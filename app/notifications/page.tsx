"use client";

import { useRouter } from "next/navigation";
import RepairPortal from "../components/RepairPortal";

export default function NotificationsPage() {
  const router = useRouter();
  return (
    <RepairPortal
      initialSection="notifications"
      onSignOut={() => {
        try {
          localStorage.removeItem("jdjs_srs_auth_session_v1");
        } catch {
          // Ignore storage error
        }
        router.push("/");
      }}
    />
  );
}
