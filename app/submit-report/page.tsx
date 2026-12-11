"use client";

import { useRouter } from "next/navigation";
import RepairPortal from "../components/RepairPortal";

export default function SubmitReportPage() {
  const router = useRouter();
  return (
    <RepairPortal
      initialSection="submit-report"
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
