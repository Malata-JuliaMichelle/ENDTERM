"use client";

import { useRouter } from "next/navigation";
import RepairPortal from "../components/RepairPortal";

export default function DashboardPage() {
  const router = useRouter();
  return (
    <RepairPortal
      initialSection="dashboard"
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
