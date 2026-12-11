"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import Image from "next/image";
import {
  ReportItem,
  NotificationItem,
  UserProfile,
  ReportStatus,
  ReportPriority,
  NavSection,
  CAMPUS_LOCATIONS,
  INITIAL_REPORTS,
  INITIAL_NOTIFICATIONS,
  createIdempotencyKey,
  getAttachmentPreviewUrl,
} from "../types/repair";
import CustomDropdown from "./CustomDropdown";
import { MarkdownRenderer, stripMarkdownSummary } from "./MarkdownRenderer";
import AccountDeactivationCard from "./AccountDeactivationCard";

interface RepairPortalProps {
  initialSection?: NavSection;
  initialUser?: {
    fullName?: string;
    email: string;
    roleTitle?: string;
  };
  onSignOut: () => void;
}

const STORAGE_KEYS = {
  REPORTS: "jdjs_srs_reports_v1",
  NOTIFICATIONS: "jdjs_srs_notifications_v1",
  PROFILE: "jdjs_srs_profile_v1",
  PROCESSED_KEYS: "jdjs_srs_idempotency_ledger_v1",
  ACTIVE_SECTION: "jdjs_srs_active_section_v1",
};

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: "Dashboard",
  "submit-report": "Submit Report",
  "my-reports": "My Reports",
  notifications: "Notifications",
  profile: "Profile",
};

const CATEGORIES = [
  "HVAC & Climate",
  "Plumbing & Structural",
  "Electrical",
  "IT & AV Equipment",
  "Furniture & Fixtures",
  "Safety & Lighting",
  "General Maintenance",
];

const PRIORITIES: ReportPriority[] = ["Low", "Medium", "High", "Urgent"];

const DEPARTMENTS = [
  "College of Computing & Information Sciences",
  "College of Engineering & Architecture",
  "College of Arts & Sciences",
  "University Library & Learning Commons",
  "Campus Facilities & Operations",
  "Student Affairs & Residence Halls",
];

function StatusPill({ status }: { status: ReportStatus }) {
  const styles: Record<
    ReportStatus,
    { bg: string; dot: string; label: string }
  > = {
    Pending: {
      bg: "bg-amber-50 border-amber-200/90 text-amber-700",
      dot: "bg-amber-500",
      label: "Pending",
    },
    Approved: {
      bg: "bg-teal-50 border-teal-200/90 text-teal-700",
      dot: "bg-teal-600",
      label: "Approved",
    },
    Assigned: {
      bg: "bg-indigo-50 border-indigo-200/90 text-indigo-700",
      dot: "bg-indigo-600",
      label: "Assigned",
    },
    "In Progress": {
      bg: "bg-blue-50 border-blue-200/90 text-blue-700",
      dot: "bg-blue-600",
      label: "In Progress",
    },
    "On Hold": {
      bg: "bg-slate-100 border-slate-200/90 text-slate-700",
      dot: "bg-slate-500",
      label: "On Hold",
    },
    Completed: {
      bg: "bg-emerald-50 border-emerald-200/90 text-emerald-700",
      dot: "bg-emerald-600",
      label: "Completed",
    },
    Rejected: {
      bg: "bg-red-50 border-red-200/90 text-red-700",
      dot: "bg-red-600",
      label: "Rejected",
    },
  };
  const cfg = styles[status] ?? styles.Pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap ${cfg.bg}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export default function RepairPortal({
  initialSection = "dashboard",
  initialUser,
  onSignOut,
}: RepairPortalProps) {
  const defaultEmail = initialUser?.email || "sdhjsdv@gmail.com";
  const defaultName =
    initialUser?.fullName ||
    (defaultEmail === "sdhjsdv@gmail.com"
      ? "Sdhjsdv"
      : defaultEmail
          .split("@")[0]
          .replace(/[._-]/g, " ")
          .replace(/\b\w/g, (l) => l.toUpperCase()));

  // Navigation & UI state
  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    if (typeof window !== "undefined" && initialSection === "dashboard") {
      try {
        const saved = localStorage.getItem(
          STORAGE_KEYS.ACTIVE_SECTION
        ) as NavSection | null;
        if (saved && saved in SECTION_LABELS) return saved;
      } catch {
        // Ignore storage errors
      }
    }
    return initialSection;
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userDropdownRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  // Core data state
  const [reports, setReports] = useState<ReportItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.REPORTS);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // Ignore storage errors
      }
    }
    return INITIAL_REPORTS;
  });

  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {
        // Ignore storage errors
      }
    }
    return INITIAL_NOTIFICATIONS;
  });

  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);

  // User Profile state
  const [profile, setProfile] = useState<UserProfile>(() => {
    const fallback: UserProfile = {
      fullName: defaultName,
      email: defaultEmail,
      universityId: defaultEmail,
      roleTitle: initialUser?.roleTitle || "JDJS UNIVERSITY USER",
      department: "College of Computing & Information Sciences",
      emailAlerts: true,
      smsAlerts: false,
      weeklyDigest: true,
    };
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.PROFILE);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed.email === "string") return parsed;
        }
      } catch {
        // Ignore storage errors
      }
    }
    return fallback;
  });

  // Profile form draft state
  const [profileDraft, setProfileDraft] = useState<UserProfile>(profile);
  const [profileCycle, setProfileCycle] = useState(1);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Change Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordCycle, setPasswordCycle] = useState(1);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Submit Report form state
  const [reportReporterName, setReportReporterName] = useState(
    profile.fullName
  );
  const [reportReporterEmail, setReportReporterEmail] = useState(profile.email);
  const [reportTitle, setReportTitle] = useState("");
  const [reportLocation, setReportLocation] = useState("");
  const [reportCategory, setReportCategory] = useState("HVAC & Climate");
  const [reportPriority, setReportPriority] =
    useState<ReportPriority>("Medium");
  const [reportDescription, setReportDescription] = useState("");
  const [descriptionTab, setDescriptionTab] = useState<"write" | "preview">(
    "write"
  );
  const [reportAttachment, setReportAttachment] = useState<string>("");
  const [reportAttachmentUrl, setReportAttachmentUrl] = useState<string>("");
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [submitCycle, setSubmitCycle] = useState(1);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modalFileInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  // My Reports filter & sort state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All Statuses");
  const [locationFilter, setLocationFilter] = useState<string>("All Locations");
  const [sortOrder, setSortOrder] = useState<string>("Newest First");

  // Notifications filter state
  const [notifFilter, setNotifFilter] = useState<"all" | "unread">("all");

  // Toast feedback state
  const [toast, setToast] = useState<{
    message: string;
    subtext?: string;
    type: "success" | "info";
  } | null>(null);

  // Synchronous idempotency guards
  const inFlightKeysRef = useRef<Set<string>>(new Set());
  const processedKeysRef = useRef<Set<string>>(new Set());

  // Hydrate idempotency ledger ref from localStorage on mount
  useEffect(() => {
    try {
      const savedLedger = localStorage.getItem(STORAGE_KEYS.PROCESSED_KEYS);
      if (savedLedger) {
        const parsed = JSON.parse(savedLedger);
        if (Array.isArray(parsed)) {
          processedKeysRef.current = new Set(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  // Persist changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(reports));
    } catch {
      // Ignore storage write errors
    }
  }, [reports]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.NOTIFICATIONS,
        JSON.stringify(notifications)
      );
    } catch {
      // Ignore storage write errors
    }
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
    } catch {
      // Ignore storage write errors
    }
  }, [profile]);

  const recordProcessedKey = (key: string) => {
    processedKeysRef.current.add(key);
    try {
      localStorage.setItem(
        STORAGE_KEYS.PROCESSED_KEYS,
        JSON.stringify(Array.from(processedKeysRef.current))
      );
    } catch {
      // Ignore storage write errors
    }
  };

  const showToast = (
    message: string,
    subtext?: string,
    type: "success" | "info" = "success"
  ) => {
    setToast({ message, subtext, type });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Close user dropdown on outside click or Escape
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        userDropdownRef.current &&
        !userDropdownRef.current.contains(e.target as Node)
      ) {
        setUserDropdownOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setUserDropdownOpen(false);
        setSelectedReport(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // Scroll main viewport to top smoothly when switching sections
  const navigateToSection = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
    setSubmitError(null);
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SECTION, section);
    } catch {
      // Ignore storage errors
    }
    mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const userInitial = (profile.fullName.trim()[0] || "S").toUpperCase();

  // Deterministic idempotency key for current report draft
  const currentReportIdempotencyKey = useMemo(
    () =>
      createIdempotencyKey(
        "submit-report",
        `${reportReporterName}|${reportReporterEmail}|${reportTitle}|${reportLocation}|${reportDescription}|${reportAttachment}`,
        submitCycle
      ),
    [
      reportReporterName,
      reportReporterEmail,
      reportTitle,
      reportLocation,
      reportDescription,
      reportAttachment,
      submitCycle,
    ]
  );

  // Deterministic idempotency key for profile save
  const currentProfileIdempotencyKey = useMemo(
    () =>
      createIdempotencyKey(
        "save-profile",
        `${profileDraft.fullName}|${profileDraft.email}|${profileDraft.universityId}|${profileDraft.department}|${profileDraft.emailAlerts}|${profileDraft.smsAlerts}|${profileDraft.weeklyDigest}`,
        profileCycle
      ),
    [profileDraft, profileCycle]
  );

  // Markdown formatting helper for Description textarea
  const insertMarkdownSyntax = (
    prefix: string,
    suffix: string = "",
    placeholderText: string = "text"
  ) => {
    const textarea = descriptionRef.current;
    if (!textarea) {
      setReportDescription(
        (prev) =>
          `${prev}${prev ? "\n" : ""}${prefix}${placeholderText}${suffix}`
      );
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = reportDescription.slice(start, end) || placeholderText;
    const updated =
      reportDescription.slice(0, start) +
      prefix +
      selected +
      suffix +
      reportDescription.slice(end);

    setReportDescription(updated);
    setDescriptionTab("write");
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selected.length
      );
    }, 10);
  };

  // Idempotent Submit Report handler
  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedReporterName = reportReporterName.trim();
    const trimmedReporterEmail = reportReporterEmail.trim();
    const trimmedTitle = reportTitle.trim();
    const trimmedDesc = reportDescription.trim();

    if (!trimmedReporterName) {
      setSubmitError("Please enter your full name.");
      return;
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedReporterEmail || !emailPattern.test(trimmedReporterEmail)) {
      setSubmitError("Please enter a valid Gmail or email address.");
      return;
    }
    if (!trimmedTitle) {
      setSubmitError("Please enter a brief title for the issue.");
      return;
    }
    if (!reportLocation) {
      setSubmitError("Please select a campus location from the dropdown.");
      return;
    }
    if (!trimmedDesc) {
      setSubmitError(
        "Please describe what happened and any relevant safety concerns."
      );
      return;
    }

    const key = currentReportIdempotencyKey;

    if (inFlightKeysRef.current.has(key)) {
      return;
    }

    if (processedKeysRef.current.has(key)) {
      showToast(
        "Idempotent Request Deduplicated",
        `Key ${key} was already processed — prevented duplicate report creation.`,
        "info"
      );
      return;
    }

    inFlightKeysRef.current.add(key);
    setIsSubmittingReport(true);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key,
        },
        body: JSON.stringify({
          action: "create-report",
          title: trimmedTitle,
          location: reportLocation,
          description: trimmedDesc,
          attachment: reportAttachment || undefined,
          priority: reportPriority,
          category: reportCategory,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        setSubmitError(data.error || "Could not submit report.");
        return;
      }

      recordProcessedKey(key);

      const nextNum = reports.length + 1;
      const newReportId = `REP-2026-${String(nextNum).padStart(3, "0")}`;
      const todayIso = new Date().toISOString().slice(0, 10);

      const newReport: ReportItem = {
        id: newReportId,
        title: trimmedTitle,
        location: reportLocation,
        submittedAt: todayIso,
        description: trimmedDesc,
        attachment: reportAttachment || undefined,
        attachmentUrl: reportAttachmentUrl || undefined,
        status: "Pending",
        priority: reportPriority,
        category: reportCategory,
        reporterName: trimmedReporterName,
        reporterEmail: trimmedReporterEmail,
      };

      const newNotif: NotificationItem = {
        id: `NOTIF-${key}`,
        reportId: newReportId,
        title: trimmedTitle,
        message: "Your report was submitted successfully.",
        date: todayIso,
        read: false,
      };

      setReports((prev) => [newReport, ...prev]);
      setNotifications((prev) => [newNotif, ...prev]);

      // Also sync newly submitted report (with uploaded photo) to Admin & Crew localStorage queues
      try {
        const adminRaw = localStorage.getItem("jdjs_admin_requests_v1");
        const existingAdmin = adminRaw ? JSON.parse(adminRaw) : [];
        if (Array.isArray(existingAdmin)) {
          const syncedAdminReq = {
            id: newReportId,
            title: trimmedTitle,
            location: reportLocation,
            reporter: trimmedReporterName,
            reporterEmail: trimmedReporterEmail,
            assignedStaff: "Unassigned",
            status: "Pending",
            priority: reportPriority,
            submittedAt: todayIso,
            attachment: reportAttachment || undefined,
            attachmentUrl: reportAttachmentUrl || undefined,
            descriptionMarkdown: trimmedDesc,
          };
          localStorage.setItem(
            "jdjs_admin_requests_v1",
            JSON.stringify([syncedAdminReq, ...existingAdmin])
          );
        }
      } catch {
        // Ignore cross-portal sync errors
      }

      // Reset form & increment intent cycle
      setReportTitle("");
      setReportLocation("");
      setReportDescription("");
      setReportAttachment("");
      setReportAttachmentUrl("");
      setDescriptionTab("write");
      setSubmitCycle((c) => c + 1);

      showToast(
        `Report ${newReportId} Submitted`,
        `Verified with Idempotency-Key: ${key}`
      );
      navigateToSection("my-reports");
    } catch {
      setSubmitError(
        "Network error while submitting report. Please try again."
      );
    } finally {
      inFlightKeysRef.current.delete(key);
      setIsSubmittingReport(false);
    }
  };

  // Idempotent Profile Save handler
  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = currentProfileIdempotencyKey;

    if (inFlightKeysRef.current.has(key)) return;

    if (processedKeysRef.current.has(key)) {
      showToast(
        "Profile Already Up to Date",
        `Idempotent replay (${key}) — no duplicate write needed.`,
        "info"
      );
      return;
    }

    inFlightKeysRef.current.add(key);
    setIsSavingProfile(true);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key,
        },
        body: JSON.stringify({
          action: "update-profile",
          fullName: profileDraft.fullName,
          email: profileDraft.email,
          universityId: profileDraft.universityId,
        }),
      });

      const data = await response.json();
      if (response.ok && data.ok) {
        recordProcessedKey(key);
        setProfile(profileDraft);
        setProfileCycle((c) => c + 1);
        showToast("Profile Changes Saved", `Idempotency-Key: ${key}`);
      }
    } finally {
      inFlightKeysRef.current.delete(key);
      setIsSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    const key = createIdempotencyKey(
      "user-change-password",
      `${profile.email}|${newPassword.length}`,
      passwordCycle
    );

    if (inFlightKeysRef.current.has(key)) return;
    if (processedKeysRef.current.has(key)) {
      showToast(
        "Password Already Updated",
        `Idempotent replay (${key}) — no duplicate update sent.`,
        "info"
      );
      return;
    }

    inFlightKeysRef.current.add(key);
    setIsUpdatingPassword(true);

    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key,
        },
        body: JSON.stringify({
          action: "change-password",
          email: profile.email,
          currentPassword,
          newPassword,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        setPasswordError(data.error || "Unable to update password.");
        return;
      }

      recordProcessedKey(key);
      setPasswordCycle((c) => c + 1);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Your password has been updated.");
      showToast("Password Updated Successfully", `Idempotency-Key: ${key}`);
    } catch {
      setPasswordError("Network error while updating password.");
    } finally {
      inFlightKeysRef.current.delete(key);
      setIsUpdatingPassword(false);
    }
  };

  // Filtered and sorted reports for "My Reports"
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports
      .filter((r) => {
        const matchesQuery =
          !q ||
          r.id.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          (r.reporterName || "").toLowerCase().includes(q) ||
          (r.reporterEmail || "").toLowerCase().includes(q) ||
          (r.category || "").toLowerCase().includes(q) ||
          (r.priority || "").toLowerCase().includes(q);
        const matchesStatus =
          statusFilter === "All Statuses" || r.status === statusFilter;
        const matchesLocation =
          locationFilter === "All Locations" || r.location === locationFilter;
        return matchesQuery && matchesStatus && matchesLocation;
      })
      .sort((a, b) => {
        if (sortOrder === "Oldest First") {
          return a.submittedAt.localeCompare(b.submittedAt);
        }
        if (sortOrder === "Status") {
          return a.status.localeCompare(b.status);
        }
        return b.submittedAt.localeCompare(a.submittedAt);
      });
  }, [reports, searchQuery, statusFilter, locationFilter, sortOrder]);

  const allLocationFlatOptions = useMemo(
    () => [
      "All Locations",
      ...CAMPUS_LOCATIONS.flatMap((group) => group.items),
    ],
    []
  );

  const visibleNotifications = useMemo(
    () =>
      notifFilter === "unread"
        ? notifications.filter((n) => !n.read)
        : notifications,
    [notifications, notifFilter]
  );

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsRead = () => {
    if (unreadCount === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast("All notifications marked as read");
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f4f7fb] text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[252px] shrink-0 flex-col justify-between bg-[#162338] text-white transition-all duration-200 ease-in-out lg:static lg:translate-x-0 ${
          sidebarCollapsed ? "lg:w-[76px]" : "lg:w-[252px]"
        } ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div>
          {/* University Brand Header */}
          <div
            className={`flex items-center gap-3 px-5 pt-6 pb-6 ${
              sidebarCollapsed ? "lg:justify-center lg:px-3" : ""
            }`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#22324a] p-1.5 shadow-inner ring-1 ring-white/15">
              <Image
                src="/university-crest.png"
                alt="JDJS University Crest"
                width={38}
                height={38}
                className="h-full w-full object-contain rounded-lg"
              />
            </div>
            <div
              className={`min-w-0 ${sidebarCollapsed ? "lg:hidden" : ""}`}
            >
              <p className="truncate text-[14.5px] font-bold tracking-tight text-white">
                School Repair System
              </p>
              <p className="truncate text-[10.5px] font-semibold tracking-[0.14em] uppercase text-[#5c82b8] mt-0.5">
                JDJS UNIVERSITY
              </p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav
            aria-label="Main Navigation"
            className={`mt-2 space-y-1.5 ${
              sidebarCollapsed ? "px-3.5 lg:px-2.5" : "px-3.5"
            }`}
          >
            {/* Dashboard */}
            <button
              type="button"
              onClick={() => navigateToSection("dashboard")}
              title="Dashboard"
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
              } ${
                activeSection === "dashboard"
                  ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                  : "border border-transparent text-[#9fb3ce] hover:bg-white/6 hover:text-white font-medium"
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill={activeSection === "dashboard" ? "#162338" : "#d4a843"}
                stroke={activeSection === "dashboard" ? "#162338" : "#d4a843"}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 shrink-0"
              >
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline
                  points="9 22 9 12 15 12 15 22"
                  fill={activeSection === "dashboard" ? "#d4a843" : "#162338"}
                  stroke={activeSection === "dashboard" ? "#d4a843" : "#162338"}
                  strokeWidth="1.8"
                />
              </svg>
              <span className={sidebarCollapsed ? "lg:hidden" : ""}>
                Dashboard
              </span>
            </button>

            {/* Submit Report */}
            <button
              type="button"
              onClick={() => navigateToSection("submit-report")}
              title="Submit Report"
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
              } ${
                activeSection === "submit-report"
                  ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                  : "border border-transparent text-[#9fb3ce] hover:bg-white/6 hover:text-white font-medium"
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill={activeSection === "submit-report" ? "#162338" : "#d4a843"}
                stroke={activeSection === "submit-report" ? "#162338" : "#d4a843"}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 shrink-0"
              >
                <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                <path
                  d="M12 11v6"
                  stroke={activeSection === "submit-report" ? "#d4a843" : "#162338"}
                  strokeWidth="2.2"
                />
                <path
                  d="M9 14h6"
                  stroke={activeSection === "submit-report" ? "#d4a843" : "#162338"}
                  strokeWidth="2.2"
                />
              </svg>
              <span className={sidebarCollapsed ? "lg:hidden" : ""}>
                Submit Report
              </span>
            </button>

            {/* My Reports */}
            <button
              type="button"
              onClick={() => navigateToSection("my-reports")}
              title="My Reports"
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
              } ${
                activeSection === "my-reports"
                  ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                  : "border border-transparent text-[#9fb3ce] hover:bg-white/6 hover:text-white font-medium"
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill={activeSection === "my-reports" ? "#162338" : "#d4a843"}
                stroke={activeSection === "my-reports" ? "#162338" : "#d4a843"}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 shrink-0"
              >
                <line x1="8" x2="21" y1="6" y2="6" />
                <line x1="8" x2="21" y1="12" y2="12" />
                <line x1="8" x2="21" y1="18" y2="18" />
                <circle cx="4" cy="6" r="1.2" stroke="none" />
                <circle cx="4" cy="12" r="1.2" stroke="none" />
                <circle cx="4" cy="18" r="1.2" stroke="none" />
              </svg>
              <span className={sidebarCollapsed ? "lg:hidden" : ""}>
                My Reports
              </span>
            </button>

            {/* Profile */}
            <button
              type="button"
              onClick={() => navigateToSection("profile")}
              title="Profile"
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
              } ${
                activeSection === "profile"
                  ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                  : "border border-transparent text-[#9fb3ce] hover:bg-white/6 hover:text-white font-medium"
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill={activeSection === "profile" ? "#162338" : "#d4a843"}
                stroke={activeSection === "profile" ? "#162338" : "#d4a843"}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 shrink-0"
              >
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span className={sidebarCollapsed ? "lg:hidden" : ""}>
                Profile
              </span>
            </button>
          </nav>
        </div>

        {/* Sidebar Bottom Academic Year Footer */}
        <div
          className={`border-t border-white/10 px-5 py-4 text-[11.5px] leading-relaxed text-[#a8bedb] select-none ${
            sidebarCollapsed ? "lg:hidden" : ""
          }`}
        >
          <p className="font-medium">School Repair System</p>
          <p>Academic Year 2026–2027</p>
        </div>
      </aside>

      {/* Right Main Column */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top White Sticky Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white px-5 sm:px-8 py-3.5">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="w-5 h-5"
              >
                <line x1="3" x2="21" y1="6" y2="6" />
                <line x1="3" x2="21" y1="12" y2="12" />
                <line x1="3" x2="21" y1="18" y2="18" />
              </svg>
            </button>

            {/* Desktop Sidebar Collapse/Expand Toggle */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={
                sidebarCollapsed ? "Expand side menu" : "Collapse side menu"
              }
              title={
                sidebarCollapsed ? "Expand side menu" : "Collapse side menu"
              }
              className="hidden lg:inline-flex items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50/70 p-2 text-slate-600 hover:bg-slate-100 hover:text-[#162338] transition-colors cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
              >
                <line x1="3" x2="21" y1="6" y2="6" />
                <line x1="3" x2="21" y1="12" y2="12" />
                <line x1="3" x2="21" y1="18" y2="18" />
              </svg>
            </button>

            <div>
              <p className="text-[10.5px] font-bold tracking-[0.18em] uppercase text-[#c89d3c]">
                JDJS UNIVERSITY
              </p>
              <h1 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-[#162338]">
                {SECTION_LABELS[activeSection]}
              </h1>
            </div>
          </div>

          {/* Right User Profile Dropdown */}
          <div className="flex items-center gap-3">
          <div ref={userDropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setUserDropdownOpen((prev) => !prev)}
              aria-expanded={userDropdownOpen}
              aria-haspopup="menu"
              className="flex items-center gap-3 rounded-xl px-2.5 py-1.5 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#162338] text-sm font-bold text-[#d4a843] shadow-xs">
                {profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  userInitial
                )}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-[13.5px] font-bold text-[#162338] leading-tight">
                  {profile.fullName}
                </p>
                <p className="text-[11.5px] text-slate-400 leading-tight mt-0.5">
                  {profile.email}
                </p>
              </div>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                  userDropdownOpen ? "rotate-180 text-[#162338]" : ""
                }`}
              >
                <path
                  fillRule="evenodd"
                  d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            {/* Dropdown Menu */}
            {userDropdownOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200/90 bg-white py-2 shadow-[0_18px_45px_rgba(15,26,44,0.16)] z-50"
              >
                <div className="px-4 py-2.5 border-b border-slate-100">
                  <p className="text-xs font-bold text-[#162338] truncate">
                    {profile.fullName}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {profile.email}
                  </p>
                  <span className="mt-1.5 inline-block rounded-md bg-amber-50 border border-amber-200/70 px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase text-[#b88c28]">
                    {profile.roleTitle}
                  </span>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateToSection("dashboard")}
                    className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#162338] cursor-pointer"
                  >
                    <span>Dashboard Overview</span>
                    <span className="text-slate-400">
                      {reports.length} total
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateToSection("submit-report")}
                    className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#162338] cursor-pointer"
                  >
                    <span>Submit New Report</span>
                    <span className="text-[#c89d3c] font-bold">+</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateToSection("my-reports")}
                    className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#162338] cursor-pointer"
                  >
                    <span>My Reports History</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateToSection("notifications")}
                    className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#162338] cursor-pointer"
                  >
                    <span>Notifications</span>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-[#d4a843] px-1.5 py-0.2 text-[10px] font-bold text-[#162338]">
                        {unreadCount} new
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateToSection("profile")}
                    className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#162338] cursor-pointer"
                  >
                    <span>Profile & Settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      navigateToSection("profile");
                      setTimeout(() => {
                        document
                          .getElementById("user-change-password-card")
                          ?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }, 80);
                    }}
                    className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#162338] cursor-pointer"
                  >
                    <span>Change Password</span>
                  </button>
                </div>

                <div className="border-t border-slate-100 pt-1 mt-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onSignOut}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="w-4 h-4"
                    >
                      <path
                        fillRule="evenodd"
                        d="M3 4.25A2.25 2.25 0 0 1 5.25 2h5.5A2.25 2.25 0 0 1 13 4.25v2a.75.75 0 0 1-1.5 0v-2a.75.75 0 0 0-.75-.75h-5.5a.75.75 0 0 0-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 0 0 .75-.75v-2a.75.75 0 0 1 1.5 0v2A2.25 2.25 0 0 1 10.75 18h-5.5A2.25 2.25 0 0 1 3 15.75V4.25Z"
                        clipRule="evenodd"
                      />
                      <path
                        fillRule="evenodd"
                        d="M6 10a.75.75 0 0 1 .75-.75h9.546l-1.048-.943a.75.75 0 1 1 1.004-1.114l2.5 2.25a.75.75 0 0 1 0 1.114l-2.5 2.25a.75.75 0 1 1-1.004-1.114l1.048-.943H6.75A.75.75 0 0 1 6 10Z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Log Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
          </div>
        </header>

        {/* Scrollable Main Content Viewport with 50% Opacity Campus Background */}
        <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden bg-[#f4f7fb]">
          <Image
            src="/campus-bg.jpg"
            alt="JDJS University Campus Background"
            fill
            sizes="100vw"
            className="object-cover object-center opacity-50 pointer-events-none select-none"
          />
          <div
            className="absolute inset-0 bg-[#f4f7fb]/60 pointer-events-none"
            aria-hidden="true"
          />
          <main
            ref={mainScrollRef}
            className="relative z-10 flex-1 overflow-y-auto scroll-smooth p-5 sm:p-8"
          >
          {/* ==================== 1. DASHBOARD VIEW ==================== */}
          {activeSection === "dashboard" && (
            <div className="mx-auto max-w-5xl space-y-7">
              {/* Campus Hero Banner Card */}
              <div className="relative rounded-[18px] overflow-hidden shadow-md border border-slate-200/40 min-h-[210px] flex flex-col justify-between p-6 sm:p-8">
                <Image
                  src="/campus-bg.jpg"
                  alt="JDJS University Campus"
                  fill
                  sizes="(max-width: 1200px) 100vw, 1024px"
                  className="object-cover object-center"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-[#162338]/95 via-[#162338]/80 to-[#162338]/50"
                  aria-hidden="true"
                />

                <div className="relative z-10 max-w-xl space-y-2.5">
                  <span className="inline-block text-[10.5px] font-bold tracking-[0.2em] uppercase text-[#d4a843]">
                    JDJS UNIVERSITY FACILITIES
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                    Student Repair Dashboard
                  </h2>
                  <p className="text-sm text-slate-200/90 leading-relaxed">
                    Send the facilities team a clear report and track its
                    progress from your dashboard.
                  </p>
                </div>

                <div className="relative z-10 pt-5">
                  <button
                    type="button"
                    onClick={() => navigateToSection("submit-report")}
                    className="inline-flex items-center justify-center rounded-xl bg-[#d4a843] hover:bg-[#c59934] active:scale-[0.99] px-5 py-3 text-[13.5px] font-bold text-[#162338] shadow-md transition-all cursor-pointer"
                  >
                    Submit a Report
                  </button>
                </div>
              </div>

              {/* Recent Reports Card */}
              <div className="rounded-[18px] border border-slate-200/80 bg-white shadow-xs overflow-hidden">
                <div className="flex items-center justify-between px-6 sm:px-7 pt-6 pb-4">
                  <h3 className="text-[16px] font-bold text-[#162338]">
                    Recent Reports
                  </h3>
                  <button
                    type="button"
                    onClick={() => navigateToSection("my-reports")}
                    className="text-xs font-semibold text-[#b88c28] hover:text-[#8e6a18] transition-colors cursor-pointer"
                  >
                    View history →
                  </button>
                </div>

                <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                  {reports.slice(0, 5).map((report) => {
                    const previewUrl = getAttachmentPreviewUrl(
                      report.attachment,
                      report.attachmentUrl
                    );
                    return (
                      <div
                        key={report.id}
                        onClick={() => setSelectedReport(report)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedReport(report);
                          }
                        }}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 sm:px-7 py-4.5 hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          {previewUrl && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxImage({
                                  url: previewUrl,
                                  name: report.attachment || report.title,
                                });
                              }}
                              title="Click to zoom uploaded photo"
                              className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-2xs hover:ring-2 hover:ring-[#d4a843] transition-all cursor-zoom-in"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={previewUrl}
                                alt={report.attachment || report.title}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          )}
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-mono text-[11.5px] font-medium text-[#6482ad]">
                                {report.id}
                              </p>
                              {report.category && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600">
                                  {report.category}
                                </span>
                              )}
                              {report.priority && (
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${
                                    report.priority === "Urgent"
                                      ? "bg-red-50 text-red-700"
                                      : report.priority === "High"
                                      ? "bg-orange-50 text-orange-700"
                                      : report.priority === "Medium"
                                      ? "bg-amber-50 text-amber-700"
                                      : "bg-slate-100 text-slate-600"
                                  }`}
                                >
                                  {report.priority} Priority
                                </span>
                              )}
                            </div>
                            <p className="text-[14.5px] font-bold text-[#162338] truncate">
                              {report.title}
                            </p>
                            <p className="text-xs text-slate-500">
                              {report.location} · {report.submittedAt} · Reported by{" "}
                              <span className="font-medium text-slate-700">
                                {report.reporterName || profile.fullName}
                              </span>{" "}
                              ({report.reporterEmail || profile.email})
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0">
                          <StatusPill status={report.status} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. SUBMIT REPORT VIEW ==================== */}
          {activeSection === "submit-report" && (
            <div className="mx-auto max-w-3xl">
              <div className="rounded-[18px] border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
                {/* Reporting As Box */}
                <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/70 bg-[#f4f7fb] px-5 py-4 mb-7">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#162338] text-sm font-bold text-[#d4a843]">
                      {profile.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={profile.avatarUrl}
                          alt={profile.fullName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        (
                          reportReporterName.trim()[0] || userInitial
                        ).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11.5px] text-slate-500">
                        Reporting as
                      </p>
                      <p className="text-sm font-bold text-[#162338] truncate">
                        {reportReporterName.trim() || profile.fullName}
                      </p>
                      <p className="text-[11.5px] text-slate-500 truncate">
                        {reportReporterEmail.trim() || profile.email}
                      </p>
                    </div>
                  </div>
                  <span className="hidden sm:inline-block rounded-md bg-white border border-slate-200/80 px-2.5 py-1 font-mono text-[10.5px] text-slate-500">
                    Key: {currentReportIdempotencyKey}
                  </span>
                </div>

                <form
                  onSubmit={handleReportSubmit}
                  noValidate
                  className="space-y-6"
                >
                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
                    >
                      {submitError}
                    </div>
                  )}

                  {/* REPORTER NAME & GMAIL ACCOUNT */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="report-reporter-name"
                        className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                      >
                        FULL NAME
                      </label>
                      <input
                        id="report-reporter-name"
                        type="text"
                        value={reportReporterName}
                        onChange={(e) => {
                          setReportReporterName(e.target.value);
                          if (submitError) setSubmitError(null);
                        }}
                        placeholder="Enter your full name"
                        className="w-full h-[46px] rounded-[10px] border border-slate-200 bg-white px-4 text-[14px] text-slate-800 placeholder:text-slate-400 transition-all focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="report-reporter-email"
                        className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                      >
                        GMAIL ACCOUNT
                      </label>
                      <input
                        id="report-reporter-email"
                        type="email"
                        value={reportReporterEmail}
                        onChange={(e) => {
                          setReportReporterEmail(e.target.value);
                          if (submitError) setSubmitError(null);
                        }}
                        placeholder="your.name@gmail.com"
                        className="w-full h-[46px] rounded-[10px] border border-slate-200 bg-white px-4 text-[14px] text-slate-800 placeholder:text-slate-400 transition-all focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12"
                      />
                    </div>
                  </div>

                  {/* REPORT DETAILS */}
                  <div>
                    <label
                      htmlFor="report-title-input"
                      className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                    >
                      REPORT DETAILS
                    </label>
                    <input
                      id="report-title-input"
                      type="text"
                      value={reportTitle}
                      onChange={(e) => {
                        setReportTitle(e.target.value);
                        if (submitError) setSubmitError(null);
                      }}
                      placeholder="Brief title for the issue"
                      className="w-full h-[46px] rounded-[10px] border border-slate-200 bg-white px-4 text-[14px] text-slate-800 placeholder:text-slate-400 transition-all focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12"
                    />
                  </div>

                  {/* LOCATION DROPDOWN */}
                  <div>
                    <label
                      htmlFor="report-location-dropdown"
                      className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                    >
                      LOCATION
                    </label>
                    <CustomDropdown
                      id="report-location-dropdown"
                      value={reportLocation}
                      onChange={(val) => {
                        setReportLocation(val);
                        if (submitError) setSubmitError(null);
                      }}
                      placeholder="Select a campus location"
                      groups={CAMPUS_LOCATIONS}
                      searchable
                    />
                  </div>

                  {/* QoL Category & Priority Dropdowns */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="report-category-dropdown"
                        className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                      >
                        CATEGORY
                      </label>
                      <CustomDropdown
                        id="report-category-dropdown"
                        value={reportCategory}
                        onChange={setReportCategory}
                        options={CATEGORIES}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="report-priority-dropdown"
                        className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                      >
                        PRIORITY LEVEL
                      </label>
                      <CustomDropdown
                        id="report-priority-dropdown"
                        value={reportPriority}
                        onChange={(val) =>
                          setReportPriority(val as ReportPriority)
                        }
                        options={PRIORITIES}
                      />
                    </div>
                  </div>

                  {/* DESCRIPTION WITH MARKDOWN TOOLBAR & PREVIEW */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <label
                        htmlFor="report-description-textarea"
                        className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a]"
                      >
                        DESCRIPTION{" "}
                        <span className="font-normal text-slate-400 lowercase">
                          (markdown supported)
                        </span>
                      </label>

                      <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                        <button
                          type="button"
                          onClick={() => setDescriptionTab("write")}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            descriptionTab === "write"
                              ? "bg-white text-[#162338] shadow-2xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          Write
                        </button>
                        <button
                          type="button"
                          onClick={() => setDescriptionTab("preview")}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            descriptionTab === "preview"
                              ? "bg-white text-[#162338] shadow-2xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          Preview Markdown
                        </button>
                      </div>
                    </div>

                    {/* Formatting Toolbar */}
                    {descriptionTab === "write" && (
                      <div className="flex flex-wrap items-center gap-1 mb-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            insertMarkdownSyntax("**", "**", "bold text")
                          }
                          title="Bold"
                          className="rounded px-2 py-1 text-xs font-bold text-slate-700 hover:bg-white hover:shadow-2xs cursor-pointer"
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            insertMarkdownSyntax("*", "*", "italic text")
                          }
                          title="Italic"
                          className="rounded px-2 py-1 text-xs italic font-serif text-slate-700 hover:bg-white hover:shadow-2xs cursor-pointer"
                        >
                          I
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            insertMarkdownSyntax("`", "`", "Room 301")
                          }
                          title="Inline Code / Tag"
                          className="rounded px-2 py-1 font-mono text-xs text-slate-700 hover:bg-white hover:shadow-2xs cursor-pointer"
                        >
                          {"</>"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            insertMarkdownSyntax("\n- ", "", "List item")
                          }
                          title="Bullet List"
                          className="rounded px-2 py-1 text-xs text-slate-700 hover:bg-white hover:shadow-2xs cursor-pointer"
                        >
                          • List
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            insertMarkdownSyntax("\n- [ ] ", "", "Safety check")
                          }
                          title="Checklist Item"
                          className="rounded px-2 py-1 text-xs text-slate-700 hover:bg-white hover:shadow-2xs cursor-pointer"
                        >
                          ☑ Task
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            insertMarkdownSyntax(
                              "\n> ",
                              "",
                              "Important safety note"
                            )
                          }
                          title="Quote / Callout"
                          className="rounded px-2 py-1 text-xs text-slate-700 hover:bg-white hover:shadow-2xs cursor-pointer"
                        >
                          ❝ Note
                        </button>
                      </div>
                    )}

                    {descriptionTab === "write" ? (
                      <textarea
                        id="report-description-textarea"
                        ref={descriptionRef}
                        rows={5}
                        value={reportDescription}
                        onChange={(e) => {
                          setReportDescription(e.target.value);
                          if (submitError) setSubmitError(null);
                        }}
                        placeholder="Describe what happened, when you noticed it, and any safety concerns."
                        className="w-full rounded-[10px] border border-slate-200 bg-white p-4 text-[14px] text-slate-800 placeholder:text-slate-400 transition-all focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12 resize-y"
                      />
                    ) : (
                      <div className="min-h-[132px] rounded-[10px] border border-slate-200 bg-slate-50/50 p-4">
                        <MarkdownRenderer content={reportDescription} />
                      </div>
                    )}
                  </div>

                  {/* OPTIONAL IMAGE / ATTACHMENT */}
                  <div>
                    <label className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2">
                      OPTIONAL IMAGE / ATTACHMENT
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setReportAttachment(file.name);
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === "string") {
                              setReportAttachmentUrl(reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="hidden"
                    />

                    <div
                      onClick={() => fileInputRef.current?.click()}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 px-6 py-6 text-center hover:border-[#162338]/40 hover:bg-slate-50 transition-all cursor-pointer"
                    >
                      {reportAttachment ? (
                        <div className="w-full space-y-3">
                          {reportAttachmentUrl && (
                            <div className="mx-auto max-w-xs overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={reportAttachmentUrl}
                                alt={reportAttachment}
                                className="max-h-44 w-full rounded-lg object-contain bg-slate-100"
                              />
                            </div>
                          )}
                          <div className="flex items-center justify-center gap-3">
                            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#162338] text-xs font-bold text-[#d4a843]">
                              📎
                            </span>
                            <div className="text-left min-w-0">
                              <p className="text-xs font-bold text-[#162338] truncate">
                                {reportAttachment}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Attached and ready for submission
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setReportAttachment("");
                                setReportAttachmentUrl("");
                                if (fileInputRef.current) {
                                  fileInputRef.current.value = "";
                                }
                              }}
                              className="ml-2 rounded-md bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-100 cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="text-xs font-semibold text-[#162338]">
                            Click to attach a photo or document
                          </p>
                          <p className="mt-1 text-[11.5px] text-slate-400">
                            Supports JPG, PNG, or PDF up to 10MB
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Submit & Clear Buttons */}
                  <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setReportTitle("");
                        setReportLocation("");
                        setReportDescription("");
                        setReportAttachment("");
                        setSubmitError(null);
                      }}
                      className="w-full sm:w-auto rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                    >
                      Clear Form
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingReport}
                      className="w-full sm:w-auto min-w-[170px] rounded-xl bg-[#162338] hover:bg-[#1f314d] active:scale-[0.995] px-6 py-3 text-[13.5px] font-semibold text-white shadow-md transition-all cursor-pointer disabled:opacity-60"
                    >
                      {isSubmittingReport ? "Submitting..." : "Submit Report"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* ==================== 3. MY REPORTS VIEW ==================== */}
          {activeSection === "my-reports" && (
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <div>
                  <h2 className="text-2xl font-bold text-[#162338]">
                    My Reports
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Track your complete report history and current statuses.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => navigateToSection("submit-report")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all cursor-pointer self-start sm:self-auto"
                >
                  <span>+ Submit New Report</span>
                </button>
              </div>

              {/* QoL Search & Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                <div className="sm:col-span-5 relative">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  >
                    <path
                      fillRule="evenodd"
                      d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by ID, title, or keyword..."
                    className="w-full h-[38px] rounded-[10px] border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <CustomDropdown
                    compact
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      "All Statuses",
                      "In Progress",
                      "Pending",
                      "Completed",
                    ]}
                    ariaLabel="Filter by status"
                  />
                </div>
                <div className="sm:col-span-2">
                  <CustomDropdown
                    compact
                    value={locationFilter}
                    onChange={setLocationFilter}
                    options={allLocationFlatOptions}
                    ariaLabel="Filter by campus location"
                  />
                </div>
                <div className="sm:col-span-2">
                  <CustomDropdown
                    compact
                    value={sortOrder}
                    onChange={setSortOrder}
                    options={["Newest First", "Oldest First", "Status"]}
                    ariaLabel="Sort reports"
                  />
                </div>
              </div>

              {/* Scrollable Table Card */}
              <div className="rounded-[18px] border border-slate-200/80 bg-white shadow-xs overflow-hidden">
                <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                  <table className="w-full text-left border-collapse min-w-[940px]">
                    <thead className="sticky top-0 z-10 bg-[#f8fafd] border-b border-slate-200/80">
                      <tr className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a]">
                        <th className="py-4 pl-6 pr-4">REPORT ID</th>
                        <th className="py-4 px-4">REPORT DETAILS</th>
                        <th className="py-4 px-4">REPORTER</th>
                        <th className="py-4 px-4">LOCATION</th>
                        <th className="py-4 px-4">SUBMITTED</th>
                        <th className="py-4 px-4">ATTACHMENT</th>
                        <th className="py-4 pl-4 pr-6">STATUS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredReports.length > 0 ? (
                        filteredReports.map((report) => (
                          <tr
                            key={report.id}
                            onClick={() => setSelectedReport(report)}
                            className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                          >
                            <td className="py-5 pl-6 pr-4 font-mono text-xs font-medium text-[#4a6fa5] whitespace-nowrap">
                              {report.id}
                            </td>
                            <td className="py-5 px-4 max-w-[290px]">
                              <p className="font-bold text-[#162338] text-[14px] truncate">
                                {report.title}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500 truncate">
                                {stripMarkdownSummary(report.description)}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                {report.category && (
                                  <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-600">
                                    {report.category}
                                  </span>
                                )}
                                {report.priority && (
                                  <span
                                    className={`inline-block rounded px-2 py-0.5 text-[10.5px] font-semibold ${
                                      report.priority === "Urgent"
                                        ? "bg-red-50 text-red-700"
                                        : report.priority === "High"
                                        ? "bg-orange-50 text-orange-700"
                                        : report.priority === "Medium"
                                        ? "bg-amber-50 text-amber-700"
                                        : "bg-slate-100 text-slate-600"
                                    }`}
                                  >
                                    {report.priority} Priority
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-5 px-4 max-w-[190px]">
                              <p className="text-xs font-semibold text-[#162338] truncate">
                                {report.reporterName || profile.fullName}
                              </p>
                              <p className="mt-0.5 text-[11.5px] text-slate-500 truncate">
                                {report.reporterEmail || profile.email}
                              </p>
                            </td>
                            <td className="py-5 px-4 text-xs font-medium text-slate-700 max-w-[160px]">
                              {report.location}
                            </td>
                            <td className="py-5 px-4 text-xs text-slate-600 whitespace-nowrap">
                              {report.submittedAt}
                            </td>
                            <td className="py-5 px-4 text-xs text-slate-500">
                              {report.attachment ? (
                                <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-[11.5px] font-medium text-slate-700 max-w-[190px]">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={
                                      getAttachmentPreviewUrl(
                                        report.attachment,
                                        report.attachmentUrl
                                      ) || ""
                                    }
                                    alt={report.attachment}
                                    className="h-6 w-6 shrink-0 rounded object-cover border border-slate-200 bg-slate-100"
                                  />
                                  <span className="truncate">
                                    {report.attachment}
                                  </span>
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-5 pl-4 pr-6 whitespace-nowrap">
                              <StatusPill status={report.status} />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-12 text-center text-sm text-slate-400"
                          >
                            No reports match your current filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 4. NOTIFICATIONS VIEW ==================== */}
          {activeSection === "notifications" && (
            <div className="mx-auto max-w-3xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <div>
                  <h2 className="text-2xl font-bold text-[#162338]">
                    Notifications
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Updates about your submitted reports.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setNotifFilter("all")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        notifFilter === "all"
                          ? "bg-[#162338] text-white"
                          : "text-slate-600 hover:text-[#162338]"
                      }`}
                    >
                      All ({notifications.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotifFilter("unread")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        notifFilter === "unread"
                          ? "bg-[#162338] text-white"
                          : "text-slate-600 hover:text-[#162338]"
                      }`}
                    >
                      Unread ({unreadCount})
                    </button>
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#284b7a] transition-colors cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-[18px] border border-slate-200/80 bg-white shadow-xs overflow-hidden divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
                {visibleNotifications.length > 0 ? (
                  visibleNotifications.map((notif) => {
                    const linkedReport = reports.find(
                      (r) => r.id === notif.reportId
                    );
                    return (
                      <div
                        key={notif.id}
                        onClick={() => {
                          markNotificationRead(notif.id);
                          if (linkedReport) {
                            setSelectedReport(linkedReport);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            markNotificationRead(notif.id);
                            if (linkedReport) setSelectedReport(linkedReport);
                          }
                        }}
                        className={`flex items-start justify-between gap-4 p-6 transition-colors cursor-pointer ${
                          notif.read
                            ? "bg-white hover:bg-slate-50/70"
                            : "bg-[#f8faff] hover:bg-[#f1f6ff]"
                        }`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <span
                            className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                              notif.read ? "bg-slate-300" : "bg-[#d4a843]"
                            }`}
                          />
                          <div className="space-y-1 min-w-0">
                            <p className="text-[14.5px] font-bold text-[#162338]">
                              {notif.title}
                            </p>
                            <p className="text-xs sm:text-[13px] text-slate-600">
                              {notif.message}
                            </p>
                            <p className="pt-0.5 font-mono text-[11px] font-medium text-[#6482ad]">
                              {notif.reportId}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 text-[11.5px] text-slate-400">
                          {notif.date}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-12 text-center text-sm text-slate-400">
                    You have no unread notifications.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 5. PROFILE VIEW ==================== */}
          {activeSection === "profile" && (
            <div className="mx-auto max-w-5xl space-y-6">
              <div className="rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <h2 className="text-2xl font-bold text-[#162338]">Profile</h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Manage your profile and account settings.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Navy Profile Summary Card */}
                <div className="lg:col-span-4 rounded-[18px] bg-[#162338] p-8 text-center text-white shadow-md">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          const dataUrl = reader.result;
                          setProfile((prev) => ({
                            ...prev,
                            avatarUrl: dataUrl,
                          }));
                          setProfileDraft((prev) => ({
                            ...prev,
                            avatarUrl: dataUrl,
                          }));
                          showToast(
                            "Profile Picture Updated",
                            `Uploaded ${file.name}`
                          );
                        }
                      };
                      reader.readAsDataURL(file);
                      e.target.value = "";
                    }}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    title="Click to upload profile picture"
                    className="group relative mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#4a5568] border-2 border-white/20 text-2xl font-bold text-[#d4a843] shadow-md cursor-pointer transition-transform hover:scale-[1.02]"
                  >
                    {profile.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.avatarUrl}
                        alt={profile.fullName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      userInitial
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-950/55 text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                      Change
                    </span>
                  </button>

                  <div className="mt-3 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                    >
                      {profile.avatarUrl ? "Change Photo" : "Upload Photo"}
                    </button>
                    {profile.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfile((prev) => ({
                            ...prev,
                            avatarUrl: undefined,
                          }));
                          setProfileDraft((prev) => ({
                            ...prev,
                            avatarUrl: undefined,
                          }));
                          showToast("Profile Picture Removed");
                        }}
                        className="rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-400/25 px-2.5 py-1.5 text-[11px] font-semibold text-red-200 transition-colors cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <h3 className="mt-4 text-lg font-bold text-white truncate">
                    {profile.fullName}
                  </h3>
                  <p className="mt-1 text-xs text-[#6e93c9] truncate">
                    {profile.email}
                  </p>
                  <p className="mt-3 text-[10.5px] font-semibold tracking-[0.16em] uppercase text-[#d4a843]">
                    {profile.roleTitle}
                  </p>
                </div>

                {/* Right Column: Profile Details + Account Settings */}
                <div className="lg:col-span-8 space-y-6">
                  {/* Card 1: Profile details */}
                  <div className="rounded-[18px] border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
                    <h3 className="text-[16px] font-bold text-[#162338]">
                      Profile details
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Update the information attached to your reports.
                    </p>

                    <form
                      onSubmit={handleProfileSave}
                      className="mt-6 space-y-5"
                    >
                      <div>
                        <label
                          htmlFor="profile-fullname"
                          className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                        >
                          FULL NAME
                        </label>
                        <input
                          id="profile-fullname"
                          type="text"
                          value={profileDraft.fullName}
                          onChange={(e) =>
                            setProfileDraft((prev) => ({
                              ...prev,
                              fullName: e.target.value,
                            }))
                          }
                          className="w-full h-[46px] rounded-[10px] border border-slate-200 bg-white px-4 text-[14px] text-slate-800 focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="profile-email"
                          className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                        >
                          EMAIL ADDRESS
                        </label>
                        <input
                          id="profile-email"
                          type="email"
                          value={profileDraft.email}
                          onChange={(e) =>
                            setProfileDraft((prev) => ({
                              ...prev,
                              email: e.target.value,
                            }))
                          }
                          className="w-full h-[46px] rounded-[10px] border border-slate-200 bg-white px-4 text-[14px] text-slate-800 focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="profile-univ-id"
                          className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                        >
                          UNIVERSITY ID / USERNAME
                        </label>
                        <input
                          id="profile-univ-id"
                          type="text"
                          value={profileDraft.universityId}
                          onChange={(e) =>
                            setProfileDraft((prev) => ({
                              ...prev,
                              universityId: e.target.value,
                            }))
                          }
                          className="w-full h-[46px] rounded-[10px] border border-slate-200 bg-white px-4 text-[14px] text-slate-800 focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12"
                        />
                      </div>

                      <div className="pt-1">
                        <button
                          type="submit"
                          disabled={isSavingProfile}
                          className="rounded-xl bg-[#162338] hover:bg-[#1f314d] active:scale-[0.99] px-6 py-3 text-[13.5px] font-semibold text-white shadow-sm transition-all cursor-pointer disabled:opacity-60"
                        >
                          {isSavingProfile ? "Saving..." : "Save Changes"}
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Card 2: Change password */}
                  <div
                    id="user-change-password-card"
                    className="rounded-[18px] border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-[16px] font-bold text-[#162338]">
                          Change password
                        </h3>
                        <p className="mt-1 text-xs text-slate-400">
                          Update your account password to keep your campus repair
                          portal secure.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPasswords((prev) => !prev)}
                        className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors cursor-pointer"
                      >
                        {showPasswords ? "Hide" : "Show"}
                      </button>
                    </div>

                    <form
                      onSubmit={handlePasswordChange}
                      className="mt-6 space-y-5"
                    >
                      {passwordError && (
                        <div
                          role="alert"
                          className="rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-xs font-medium text-red-700"
                        >
                          {passwordError}
                        </div>
                      )}
                      {passwordSuccess && (
                        <div
                          role="status"
                          className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs font-medium text-emerald-700"
                        >
                          {passwordSuccess}
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="user-current-password"
                          className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                        >
                          CURRENT PASSWORD
                        </label>
                        <input
                          id="user-current-password"
                          type={showPasswords ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter current password"
                          className="w-full h-[46px] rounded-[10px] border border-slate-200 bg-white px-4 text-[14px] text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="user-new-password"
                            className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                          >
                            NEW PASSWORD
                          </label>
                          <input
                            id="user-new-password"
                            type={showPasswords ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="At least 6 characters"
                            className="w-full h-[46px] rounded-[10px] border border-slate-200 bg-white px-4 text-[14px] text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="user-confirm-password"
                            className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                          >
                            CONFIRM NEW PASSWORD
                          </label>
                          <input
                            id="user-confirm-password"
                            type={showPasswords ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter new password"
                            className="w-full h-[46px] rounded-[10px] border border-slate-200 bg-white px-4 text-[14px] text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12"
                          />
                        </div>
                      </div>

                      <div className="pt-1">
                        <button
                          type="submit"
                          disabled={isUpdatingPassword}
                          className="rounded-xl bg-[#162338] hover:bg-[#1f314d] active:scale-[0.99] px-6 py-3 text-[13.5px] font-semibold text-white shadow-sm transition-all cursor-pointer disabled:opacity-60"
                        >
                          {isUpdatingPassword
                            ? "Updating..."
                            : "Update Password"}
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Card 3: Account settings */}
                  <div className="rounded-[18px] border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs space-y-5">
                    <div>
                      <h3 className="text-[16px] font-bold text-[#162338]">
                        Account settings
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        Configure your campus department, notification
                        preferences, and active session.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="profile-department-dropdown"
                        className="block text-[11px] font-bold tracking-[0.08em] uppercase text-[#243b5a] mb-2"
                      >
                        PRIMARY CAMPUS DEPARTMENT
                      </label>
                      <CustomDropdown
                        id="profile-department-dropdown"
                        value={profileDraft.department}
                        onChange={(val) => {
                          setProfileDraft((prev) => ({
                            ...prev,
                            department: val,
                          }));
                          setProfile((prev) => ({ ...prev, department: val }));
                          showToast("Department Updated", val);
                        }}
                        options={DEPARTMENTS}
                      />
                    </div>

                    <div className="space-y-3 pt-1">
                      <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3 cursor-pointer">
                        <div>
                          <p className="text-xs font-bold text-[#162338]">
                            Email status updates
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Receive an email whenever a technician updates your
                            report status.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={profileDraft.emailAlerts}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setProfileDraft((p) => ({
                              ...p,
                              emailAlerts: checked,
                            }));
                            setProfile((p) => ({ ...p, emailAlerts: checked }));
                          }}
                          className="h-4 w-4 accent-[#162338] rounded cursor-pointer"
                        />
                      </label>
                    </div>

                    <div className="border-t border-slate-100 pt-4 flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Signed in as{" "}
                        <strong className="text-slate-600">
                          {profile.email}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 px-4 py-2 text-xs font-semibold text-red-700 transition-colors cursor-pointer"
                      >
                        Log Out
                      </button>
                    </div>
                  </div>

                  {/* Card 4: Account Deactivation */}
                  <AccountDeactivationCard
                    accountName={profile.fullName}
                    accountEmail={profile.email}
                    roleLabel="Student / Campus User"
                    onConfirmDeactivate={(reason) => {
                      try {
                        const logsRaw = localStorage.getItem(
                          "jdjs_admin_logs_v1"
                        );
                        const logs = logsRaw ? JSON.parse(logsRaw) : [];
                        if (Array.isArray(logs)) {
                          logs.unshift({
                            id: `LOG-DEACT-${profile.email}`,
                            title: `User account deactivated: ${profile.fullName}`,
                            category: "Account",
                            actor: profile.fullName,
                            userId: profile.universityId,
                            userName: profile.fullName,
                            dateTime: "Just now",
                            detailsMarkdown: `User **${profile.fullName}** (${profile.email}) deactivated their account.\n\n- **Reason:** ${reason}`,
                          });
                          localStorage.setItem(
                            "jdjs_admin_logs_v1",
                            JSON.stringify(logs)
                          );
                        }
                      } catch {
                        // Ignore
                      }
                      onSignOut();
                    }}
                  />
                </div>
              </div>
            </div>
          )}
          </main>
        </div>
      </div>

      {/* ==================== REPORT DETAILS & MARKDOWN MODAL ==================== */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#162338] px-6 py-5 flex items-start justify-between gap-4 text-white">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-[#d4a843] font-semibold">
                    {selectedReport.id}
                  </span>
                  {selectedReport.priority && (
                    <span className="rounded-md bg-white/10 border border-white/15 px-2 py-0.5 text-[10.5px] font-semibold text-[#d4a843]">
                      {selectedReport.priority} Priority
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-lg font-bold text-white">
                  {selectedReport.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-300">
                  {selectedReport.location} · Submitted{" "}
                  {selectedReport.submittedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[72vh] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StatusPill status={selectedReport.status} />
                <div className="flex flex-wrap items-center gap-2">
                  {selectedReport.category && (
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {selectedReport.category}
                    </span>
                  )}
                  {selectedReport.priority && (
                    <span
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        selectedReport.priority === "Urgent"
                          ? "bg-red-50 text-red-700"
                          : selectedReport.priority === "High"
                          ? "bg-orange-50 text-orange-700"
                          : selectedReport.priority === "Medium"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {selectedReport.priority} Priority
                    </span>
                  )}
                </div>
              </div>

              {/* Submitted Report Details Summary Grid */}
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fafd] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#243b5a]/70">
                    Full Name
                  </p>
                  <p className="mt-0.5 font-semibold text-[#162338] truncate">
                    {selectedReport.reporterName || profile.fullName}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#243b5a]/70">
                    Gmail Account
                  </p>
                  <p className="mt-0.5 font-medium text-slate-700 truncate">
                    {selectedReport.reporterEmail || profile.email}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#243b5a]/70">
                    Campus Location
                  </p>
                  <p className="mt-0.5 font-medium text-slate-700">
                    {selectedReport.location}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#243b5a]/70">
                    Date Submitted
                  </p>
                  <p className="mt-0.5 font-medium text-slate-700">
                    {selectedReport.submittedAt}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#243b5a] mb-2">
                  Formatted Report Description (Markdown)
                </p>
                <MarkdownRenderer content={selectedReport.description} />
              </div>

              {/* Hidden file input to attach/replace image directly inside the Report Modal */}
              <input
                ref={modalFileInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && selectedReport) {
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") {
                        const dataUrl = reader.result;
                        setReports((prev) =>
                          prev.map((r) =>
                            r.id === selectedReport.id
                              ? {
                                  ...r,
                                  attachment: file.name,
                                  attachmentUrl: dataUrl,
                                }
                              : r
                          )
                        );
                        setSelectedReport((prev) =>
                          prev
                            ? {
                                ...prev,
                                attachment: file.name,
                                attachmentUrl: dataUrl,
                              }
                            : prev
                        );
                        showToast(
                          "Attachment Image Updated",
                          `Bound ${file.name} to ${selectedReport.id}`
                        );
                      }
                    };
                    reader.readAsDataURL(file);
                  }
                }}
                className="hidden"
              />

              {selectedReport.attachment ? (
                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs">
                    <span className="font-medium text-slate-700 truncate pr-2">
                      📎 Attachment:{" "}
                      <strong className="text-[#162338]">
                        {selectedReport.attachment}
                      </strong>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => modalFileInputRef.current?.click()}
                        className="rounded-md border border-slate-200 bg-white hover:bg-slate-100 px-2 py-1 text-[11px] font-semibold text-[#162338] transition-colors cursor-pointer"
                      >
                        {selectedReport.attachmentUrl
                          ? "Change Photo"
                          : "Load Local File"}
                      </button>
                      <span className="text-emerald-700 font-semibold">
                        Verified
                      </span>
                    </div>
                  </div>

                  {/* Visible Image Preview in Report Window */}
                  <div className="p-3 bg-slate-100/70 flex flex-col items-center">
                    {(() => {
                      const previewUrl = getAttachmentPreviewUrl(
                        selectedReport.attachment,
                        selectedReport.attachmentUrl
                      );
                      if (!previewUrl) return null;
                      return (
                        <div className="relative w-full overflow-hidden rounded-lg border border-slate-200/80 bg-[#0f1a2c]/5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewUrl}
                            alt={`Attachment ${selectedReport.attachment}`}
                            onClick={() =>
                              setLightboxImage({
                                url: previewUrl,
                                name: selectedReport.attachment || "Attachment",
                              })
                            }
                            className="max-h-64 w-full object-contain cursor-zoom-in transition-transform duration-200 hover:scale-[1.01]"
                          />
                          <div className="flex items-center justify-between bg-white/95 px-3 py-2 border-t border-slate-200/70 text-[11px] text-slate-500">
                            <span>Click image to view full screen</span>
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxImage({
                                  url: previewUrl,
                                  name:
                                    selectedReport.attachment || "Attachment",
                                })
                              }
                              className="font-semibold text-[#162338] hover:underline cursor-pointer"
                            >
                              ⤢ Expand Full Size
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-3 text-xs">
                  <span className="text-slate-500">
                    No attachment uploaded for this report.
                  </span>
                  <button
                    type="button"
                    onClick={() => modalFileInputRef.current?.click()}
                    className="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-3 py-1.5 text-[11.5px] font-semibold text-[#162338] transition-colors cursor-pointer"
                  >
                    + Attach Photo
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 bg-slate-50 px-6 py-3.5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== FULL-SCREEN ATTACHMENT LIGHTBOX ==================== */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-4xl w-full flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white mb-3 px-1">
              <p className="text-sm font-semibold truncate">
                📎 {lightboxImage.name}
              </p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                ✕ Close Preview
              </button>
            </div>
            <div className="w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-900 shadow-2xl p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxImage.url}
                alt={lightboxImage.name}
                className="max-h-[80vh] w-full object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== FLOATING TOAST NOTIFICATION ==================== */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl bg-[#162338] text-white px-4 py-3.5 shadow-2xl border border-white/15 flex items-start gap-3"
        >
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#d4a843] text-[#162338] text-xs font-bold">
            ✓
          </span>
          <div className="text-xs">
            <p className="font-bold text-white">{toast.message}</p>
            {toast.subtext && (
              <p className="mt-0.5 text-[11px] text-slate-300 font-mono">
                {toast.subtext}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
