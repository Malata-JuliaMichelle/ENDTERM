"use client";

import { useRouter } from "next/navigation";
import CrewPortal from "../components/CrewPortal";

export default function CrewDashboardRoute() {
  const router = useRouter();

  return (
    <CrewPortal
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
