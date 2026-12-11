"use client";

import { useRouter } from "next/navigation";
import RepairPortal from "../components/RepairPortal";

export default function MyReportsPage() {
  const router = useRouter();
  return (
    <RepairPortal
      initialSection="my-reports"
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
