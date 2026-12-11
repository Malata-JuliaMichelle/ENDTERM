"use client";

import React, { useState } from "react";
import Image from "next/image";
import LoginCard, { AuthenticatedUser } from "./components/LoginCard";
import RepairPortal from "./components/RepairPortal";
import AdminPortal from "./components/AdminPortal";
import CrewPortal from "./components/CrewPortal";

const SESSION_STORAGE_KEY = "jdjs_srs_auth_session_v1";

function readInitialSession(): AuthenticatedUser | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = localStorage.getItem(SESSION_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.email === "string") {
        return parsed as AuthenticatedUser;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export default function Home() {
  const [authenticatedUser, setAuthenticatedUser] =
    useState<AuthenticatedUser | null>(readInitialSession);

  const handleLoginSuccess = (user: AuthenticatedUser) => {
    setAuthenticatedUser(user);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // Ignore storage write errors
    }
  };

  const handleSignOut = () => {
    setAuthenticatedUser(null);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem("jdjs_srs_active_section_v1");
    } catch {
      // Ignore storage errors
    }
  };

  if (authenticatedUser) {
    if (authenticatedUser.portalRole === "admin") {
      return <AdminPortal onSignOut={handleSignOut} />;
    }

    if (authenticatedUser.portalRole === "crew") {
      return <CrewPortal onSignOut={handleSignOut} />;
    }

    return (
      <RepairPortal
        initialUser={authenticatedUser}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-between overflow-y-auto bg-[#0f1a2c] px-4 py-6 sm:py-10">
      {/* Full-Bleed University Campus Background & Navy Overlay */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none">
        <Image
          src="/campus-bg.jpg"
          alt="JDJS University Campus Entrance"
          fill
          preload
          sizes="100vw"
          className="object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-[#101b2d]/78 backdrop-blur-[1px]"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#0d1626]/40 via-transparent to-[#0b1320]/70"
          aria-hidden="true"
        />
      </div>

      {/* Top Crest Emblem */}
      <header className="relative z-10 flex flex-col items-center pt-1 sm:pt-2">
        <div className="relative flex h-[112px] w-[108px] sm:h-[124px] sm:w-[118px] items-center justify-center rounded-2xl bg-[#162231] p-2 shadow-[0_14px_34px_rgba(0,0,0,0.45)] ring-1 ring-white/15">
          <Image
            src="/university-crest.png"
            alt="JDJS University Crest"
            width={106}
            height={112}
            preload
            className="h-full w-full object-contain rounded-xl"
          />
        </div>
      </header>

      {/* Center Login Card */}
      <main className="relative z-10 my-auto flex w-full flex-col items-center justify-center py-6">
        <LoginCard onLoginSuccess={handleLoginSuccess} />
      </main>

      {/* Bottom Tagline */}
      <footer className="relative z-10 pb-1 text-center">
        <p className="text-[13px] font-normal tracking-wide text-slate-300/80 select-none">
          Campus concerns, tracked in one place.
        </p>
      </footer>
    </div>
  );
}
