"use client";

import { useRouter } from "next/navigation";
import AdminPortal from "../components/AdminPortal";

export default function AdminDashboardRoute() {
  const router = useRouter();
  return (
    <AdminPortal
      onSignOut={() => {
        try {
          localStorage.removeItem("jdjs_srs_auth_session_v1");
        } catch {
          // Ignore
        }
        router.push("/");
      }}
    />
  );
}
