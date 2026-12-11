"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import Image from "next/image";
import {
  CREW_TODAY_ISO,
  CrewCompletionReport,
  CrewNavSection,
  CrewNotification,
  CrewProfile,
  CrewRepairRequest,
  CrewRequestStatus,
  INITIAL_CREW_NOTIFICATIONS,
  INITIAL_CREW_PROFILE,
  INITIAL_CREW_REQUESTS,
} from "../types/crew";
import {
  createIdempotencyKey,
  getAttachmentPreviewUrl,
} from "../types/repair";
import CustomDropdown from "./CustomDropdown";
import { MarkdownRenderer } from "./MarkdownRenderer";
import AccountDeactivationCard from "./AccountDeactivationCard";
import CrewCompletionModal from "./CrewCompletionModal";

interface CrewPortalProps {
  initialSection?: CrewNavSection;
  onSignOut: () => void;
}

const CREW_STORAGE_KEYS = {
  REQUESTS: "jdjs_crew_requests_v3",
  NOTIFICATIONS: "jdjs_crew_notifications_v2",
  PROFILE: "jdjs_crew_profile_v2",
  LEDGER: "jdjs_crew_idempotency_ledger_v1",
};

function CrewStatusPill({ status }: { status: CrewRequestStatus }) {
  const styles: Record<CrewRequestStatus, { pill: string; dot: string }> = {
    Pending: {
      pill: "bg-amber-50 border-amber-200/80 text-amber-800",
      dot: "bg-amber-500",
    },
    Approved: {
      pill: "bg-sky-50 border-sky-200/80 text-sky-700",
      dot: "bg-sky-600",
    },
    Assigned: {
      pill: "bg-blue-50 border-blue-200/80 text-blue-700",
      dot: "bg-blue-600",
    },
    "In Progress": {
      pill: "bg-amber-50 border-amber-200/80 text-amber-800",
      dot: "bg-amber-500",
    },
    "On Hold": {
      pill: "bg-orange-50 border-orange-200/80 text-orange-700",
      dot: "bg-orange-600",
    },
    Completed: {
      pill: "bg-emerald-50 border-emerald-200/80 text-emerald-700",
      dot: "bg-emerald-600",
    },
    Rejected: {
      pill: "bg-rose-50 border-rose-200/80 text-rose-700",
      dot: "bg-rose-600",
    },
  };
  const s = styles[status] ?? styles.Assigned;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${s.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

export default function CrewPortal({
  initialSection = "dashboard",
  onSignOut,
}: CrewPortalProps) {
  const [activeSection, setActiveSection] =
    useState<CrewNavSection>(initialSection);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notifPopoverRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const crewAvatarInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<CrewProfile>(INITIAL_CREW_PROFILE);
  const [profileDraft, setProfileDraft] = useState<CrewProfile>(
    INITIAL_CREW_PROFILE
  );
  const [requests, setRequests] = useState<CrewRepairRequest[]>(
    INITIAL_CREW_REQUESTS
  );
  const [notifications, setNotifications] = useState<CrewNotification[]>(
    INITIAL_CREW_NOTIFICATIONS
  );

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const savedProfile = localStorage.getItem(CREW_STORAGE_KEYS.PROFILE);
        if (savedProfile) {
          const parsed = JSON.parse(savedProfile);
          if (parsed && typeof parsed.email === "string") {
            const merged = { ...INITIAL_CREW_PROFILE, ...parsed };
            setProfile(merged);
            setProfileDraft(merged);
          }
        }
        const savedReqs = localStorage.getItem(CREW_STORAGE_KEYS.REQUESTS);
        if (savedReqs) {
          const parsed = JSON.parse(savedReqs);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRequests(parsed);
          }
        }
        const savedNotifs = localStorage.getItem(
          CREW_STORAGE_KEYS.NOTIFICATIONS
        );
        if (savedNotifs) {
          const parsed = JSON.parse(savedNotifs);
          if (Array.isArray(parsed)) {
            setNotifications(parsed);
          }
        }
      } catch {
        // Ignore storage read errors
      }
    });
  }, []);

  // Filters & sorting for My Assigned Tasks
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [buildingFilter, setBuildingFilter] = useState("All buildings");
  const [assignedDateFilter, setAssignedDateFilter] = useState("All dates");
  const [deadlineFilter, setDeadlineFilter] = useState("All deadlines");
  const [sortBy, setSortBy] = useState<
    "newest" | "deadline" | "overdue"
  >("newest");

  // Filters for Work History
  const [historyDateFilter, setHistoryDateFilter] = useState("All dates");
  const [historyBuildingFilter, setHistoryBuildingFilter] =
    useState("All buildings");
  const [historyStatusFilter, setHistoryStatusFilter] =
    useState("All statuses");

  // Notifications filter
  const [notifTabFilter, setNotifTabFilter] = useState<"all" | "unread">("all");

  // Profile & password state
  const [profileCycle, setProfileCycle] = useState(1);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordCycle, setPasswordCycle] = useState(1);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Modals
  const [selectedRequest, setSelectedRequest] =
    useState<CrewRepairRequest | null>(null);
  const [taskModalMinimized, setTaskModalMinimized] = useState(false);
  const [collapsedTaskSections, setCollapsedTaskSections] = useState<
    Record<"A" | "B" | "C" | "D" | "E", boolean>
  >({
    A: false,
    B: false,
    C: false,
    D: false,
    E: false,
  });
  const toggleTaskSection = (sec: "A" | "B" | "C" | "D" | "E") => {
    setCollapsedTaskSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
  };
  const [progressNoteDraft, setProgressNoteDraft] = useState("");
  const [onHoldModalRequest, setOnHoldModalRequest] =
    useState<CrewRepairRequest | null>(null);
  const [onHoldReasonDraft, setOnHoldReasonDraft] = useState("");
  const [onHoldError, setOnHoldError] = useState<string | null>(null);
  const [completionModalRequest, setCompletionModalRequest] =
    useState<CrewRepairRequest | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [quickNoteTaskId, setQuickNoteTaskId] = useState<string | null>(null);
  const [quickNoteText, setQuickNoteText] = useState("");
  const quickPhotoTaskIdRef = useRef<string | null>(null);
  const quickPhotoInputRef = useRef<HTMLInputElement>(null);

  // Toast
  const [toast, setToast] = useState<{
    title: string;
    subtitle?: string;
  } | null>(null);

  const processedKeysRef = useRef<Set<string>>(new Set());
  const actionCycleRef = useRef(1);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CREW_STORAGE_KEYS.LEDGER);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          processedKeysRef.current = new Set(parsed);
        }
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        CREW_STORAGE_KEYS.REQUESTS,
        JSON.stringify(requests)
      );
    } catch {
      // Ignore
    }
  }, [requests]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CREW_STORAGE_KEYS.NOTIFICATIONS,
        JSON.stringify(notifications)
      );
    } catch {
      // Ignore
    }
  }, [notifications]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
      if (
        notifPopoverRef.current &&
        !notifPopoverRef.current.contains(e.target as Node)
      ) {
        setNotifPopoverOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileMenuOpen(false);
        setNotifPopoverOpen(false);
        setSelectedRequest(null);
        setOnHoldModalRequest(null);
        setCompletionModalRequest(null);
        setLightboxImage(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const showToast = (title: string, subtitle?: string) => {
    setToast({ title, subtitle });
  };

  const registerIdempotentAction = (
    scope: string,
    signature: string
  ): { allowed: boolean; key: string } => {
    const cycle = actionCycleRef.current;
    const key = createIdempotencyKey(scope, signature, cycle);
    if (processedKeysRef.current.has(key)) {
      return { allowed: false, key };
    }
    processedKeysRef.current.add(key);
    actionCycleRef.current = cycle + 1;
    try {
      localStorage.setItem(
        CREW_STORAGE_KEYS.LEDGER,
        JSON.stringify(Array.from(processedKeysRef.current))
      );
    } catch {
      // Ignore
    }
    return { allowed: true, key };
  };

  const navigateTo = (section: CrewNavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
    setNotifPopoverOpen(false);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Security & Access Control: Staff can ONLY access requests assigned to their account
  const myRequests = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.assignedTo === profile.name ||
          r.assignedToId === profile.universityId
      ),
    [requests, profile.name, profile.universityId]
  );

  const isOverdueTask = (req: CrewRepairRequest) =>
    Boolean(
      req.expectedCompletionDate &&
        req.expectedCompletionDate < CREW_TODAY_ISO &&
        req.status !== "Completed" &&
        req.status !== "Rejected" &&
        !req.cancelledAssignment
    );

  // Sync changes to Admin & Student portals via shared storage
  const syncCrossPortal = (
    req: CrewRepairRequest,
    adminNotifTitle: string,
    adminNotifMessage: string,
    adminNotifType: "status" | "completed",
    logTitle: string,
    logCategory: "Status update" | "Completed",
    idempotencyKey: string
  ) => {
    try {
      const adminRaw = localStorage.getItem("jdjs_admin_requests_v1");
      if (adminRaw) {
        const parsed = JSON.parse(adminRaw);
        if (Array.isArray(parsed)) {
          const updated = parsed.map((item: { id: string }) =>
            item.id === req.id
              ? {
                  ...item,
                  status: req.status,
                  completionReport: req.completionReport,
                  completedAtIso:
                    req.status === "Completed" ? CREW_TODAY_ISO : undefined,
                }
              : item
          );
          localStorage.setItem(
            "jdjs_admin_requests_v1",
            JSON.stringify(updated)
          );
        }
      }

      const adminNotifsRaw = localStorage.getItem(
        "jdjs_admin_notifications_v1"
      );
      const adminNotifs = adminNotifsRaw ? JSON.parse(adminNotifsRaw) : [];
      if (Array.isArray(adminNotifs)) {
        adminNotifs.unshift({
          id: `ANOTIF-${idempotencyKey}`,
          requestId: req.id,
          title: adminNotifTitle,
          message: adminNotifMessage,
          type: adminNotifType,
          timestamp: "Just now",
          read: false,
        });
        localStorage.setItem(
          "jdjs_admin_notifications_v1",
          JSON.stringify(adminNotifs)
        );
      }

      const logsRaw = localStorage.getItem("jdjs_admin_logs_v1");
      const logs = logsRaw ? JSON.parse(logsRaw) : [];
      if (Array.isArray(logs)) {
        logs.unshift({
          id: `LOG-${idempotencyKey}`,
          title: logTitle,
          category: logCategory,
          actor: profile.name,
          userId: profile.universityId,
          userName: profile.name,
          relatedRequestId: req.id,
          dateTime: "Just now",
          detailsMarkdown: adminNotifMessage,
          idempotencyKey,
        });
        localStorage.setItem("jdjs_admin_logs_v1", JSON.stringify(logs));
      }

      const userRaw = localStorage.getItem("jdjs_srs_reports_v1");
      if (userRaw) {
        const parsed = JSON.parse(userRaw);
        if (Array.isArray(parsed)) {
          const updated = parsed.map((item: { id: string }) =>
            item.id === req.id ? { ...item, status: req.status } : item
          );
          localStorage.setItem("jdjs_srs_reports_v1", JSON.stringify(updated));
        }
      }

      const userNotifsRaw = localStorage.getItem("jdjs_srs_notifications_v1");
      const userNotifs = userNotifsRaw ? JSON.parse(userNotifsRaw) : [];
      if (Array.isArray(userNotifs)) {
        userNotifs.unshift({
          id: `UNOTIF-${idempotencyKey}`,
          reportId: req.id,
          title: req.title,
          message: `Maintenance update (${req.status}): ${adminNotifMessage}`,
          date: CREW_TODAY_ISO,
          read: false,
        });
        localStorage.setItem(
          "jdjs_srs_notifications_v1",
          JSON.stringify(userNotifs)
        );
      }
    } catch {
      // Ignore cross-portal storage sync issues
    }
  };

  // Accept Assignment
  const handleAcceptAssignment = (req: CrewRepairRequest) => {
    if (req.assignedTo !== profile.name && req.assignedToId !== profile.universityId) {
      return;
    }
    const { allowed, key } = registerIdempotentAction(
      "accept-assignment",
      `${req.id}|accept`
    );
    if (!allowed) return;

    const updated: CrewRepairRequest = {
      ...req,
      acceptedByStaff: true,
      updatesTimeline: [
        {
          id: `UPD-${key}`,
          timestamp: `${CREW_TODAY_ISO} · Accepted`,
          updatedBy: profile.name,
          status: req.status,
          note: "Assignment accepted by maintenance staff.",
        },
        ...req.updatesTimeline,
      ],
    };

    setRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
    if (selectedRequest?.id === req.id) setSelectedRequest(updated);
    syncCrossPortal(
      updated,
      `Assignment Accepted: ${req.id}`,
      `${profile.name} (${profile.universityId}) accepted assignment ${req.id}.`,
      "status",
      `Staff accepted assignment ${req.id}`,
      "Status update",
      key
    );
    showToast(`Accepted ${req.id}`, "Assignment acknowledged");
  };

  // Start Repair / Resume Repair (valid transition -> In Progress)
  const handleStartRepair = (req: CrewRepairRequest) => {
    if (req.status !== "Assigned" && req.status !== "On Hold") return;
    const { allowed, key } = registerIdempotentAction(
      "start-repair",
      `${req.id}|In Progress`
    );
    if (!allowed) return;

    const updated: CrewRepairRequest = {
      ...req,
      acceptedByStaff: true,
      status: "In Progress",
      onHoldReason: undefined,
      updatesTimeline: [
        {
          id: `UPD-${key}`,
          timestamp: `${CREW_TODAY_ISO} · In Progress`,
          updatedBy: profile.name,
          status: "In Progress",
          note:
            req.status === "On Hold"
              ? "Repair resumed and moved back to In Progress."
              : "Repair work started on site.",
        },
        ...req.updatesTimeline,
      ],
    };

    setRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
    if (selectedRequest?.id === req.id) setSelectedRequest(updated);
    syncCrossPortal(
      updated,
      `Repair In Progress: ${req.id}`,
      `${profile.name} started repair work on ${req.id} (${req.location}).`,
      "status",
      `Started repair on ${req.id}`,
      "Status update",
      key
    );
    showToast(`Started Repair on ${req.id}`, "Status updated to In Progress");
  };

  // Add Progress Update Note
  const handleAddProgressNote = (req: CrewRepairRequest, note: string) => {
    const trimmed = note.trim();
    if (!trimmed) return;
    const { allowed, key } = registerIdempotentAction(
      "progress-note",
      `${req.id}|${trimmed}`
    );
    if (!allowed) return;

    const updated: CrewRepairRequest = {
      ...req,
      updatesTimeline: [
        {
          id: `UPD-${key}`,
          timestamp: `${CREW_TODAY_ISO} · Progress Note`,
          updatedBy: profile.name,
          status: req.status,
          note: trimmed,
        },
        ...req.updatesTimeline,
      ],
    };

    setRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
    if (selectedRequest?.id === req.id) setSelectedRequest(updated);
    setProgressNoteDraft("");
    syncCrossPortal(
      updated,
      `Progress Update: ${req.id}`,
      `${profile.name}: ${trimmed}`,
      "status",
      `Updated progress on ${req.id}`,
      "Status update",
      key
    );
    showToast(`Progress Updated on ${req.id}`);
  };

  // Put Task On Hold (requires reason)
  const handleConfirmOnHold = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onHoldModalRequest) return;
    const reason = onHoldReasonDraft.trim();
    if (!reason) {
      setOnHoldError("Please provide a reason for placing this task On Hold.");
      return;
    }

    const { allowed, key } = registerIdempotentAction(
      "on-hold",
      `${onHoldModalRequest.id}|${reason}`
    );
    if (!allowed) return;

    const updated: CrewRepairRequest = {
      ...onHoldModalRequest,
      status: "On Hold",
      onHoldReason: reason,
      updatesTimeline: [
        {
          id: `UPD-${key}`,
          timestamp: `${CREW_TODAY_ISO} · On Hold`,
          updatedBy: profile.name,
          status: "On Hold",
          note: `Placed On Hold: ${reason}`,
        },
        ...onHoldModalRequest.updatesTimeline,
      ],
    };

    setRequests((prev) =>
      prev.map((r) => (r.id === onHoldModalRequest.id ? updated : r))
    );
    if (selectedRequest?.id === onHoldModalRequest.id) {
      setSelectedRequest(updated);
    }
    syncCrossPortal(
      updated,
      `Task Placed On Hold: ${onHoldModalRequest.id}`,
      `${profile.name} placed ${onHoldModalRequest.id} On Hold. Reason: ${reason}`,
      "status",
      `Placed ${onHoldModalRequest.id} On Hold`,
      "Status update",
      key
    );
    setOnHoldModalRequest(null);
    setOnHoldReasonDraft("");
    setOnHoldError(null);
    showToast(`${updated.id} Placed On Hold`, "Administrator notified of delay");
  };

  // Submit Completion Report (enters Admin Verification Review before Completed)
  const handleSubmitCompletionReport = (
    requestId: string,
    report: CrewCompletionReport
  ) => {
    const target = myRequests.find((r) => r.id === requestId);
    if (!target) return;

    const { allowed, key } = registerIdempotentAction(
      "completion-report",
      `${requestId}|${report.completionDate}|${report.workPerformed}`
    );
    if (!allowed) return;

    const updated: CrewRepairRequest = {
      ...target,
      completionReport: report,
      updatesTimeline: [
        {
          id: `UPD-${key}`,
          timestamp: `${CREW_TODAY_ISO} · Completion Report`,
          updatedBy: profile.name,
          status: target.status,
          note: `Submitted completion report for Administrator verification: ${report.workPerformed}`,
        },
        ...target.updatesTimeline,
      ],
    };

    setRequests((prev) => prev.map((r) => (r.id === requestId ? updated : r)));
    if (selectedRequest?.id === requestId) setSelectedRequest(updated);
    setCompletionModalRequest(null);

    syncCrossPortal(
      updated,
      `Completion Report Submitted: ${requestId}`,
      `${profile.name} submitted a completion report for ${requestId} (${target.title}). Ready for Admin verification.`,
      "completed",
      `Submitted completion report for ${requestId}`,
      "Completed",
      key
    );
    showToast(
      `Completion Report Submitted`,
      `${requestId} sent to Administrator for verification`
    );
  };

  // Save Permitted Profile Info
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = profileDraft.name.trim() || profile.name;
    const initials = trimmedName
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const nextProfile: CrewProfile = {
      ...profile,
      name: trimmedName,
      initials: initials || profile.initials,
      email: profileDraft.email.trim() || profile.email,
      phone: profileDraft.phone.trim() || profile.phone,
      specialty: profileDraft.specialty.trim() || profile.specialty,
      shift: profileDraft.shift.trim() || profile.shift,
    };

    setProfile(nextProfile);
    setProfileCycle((c) => c + 1);
    try {
      localStorage.setItem(
        CREW_STORAGE_KEYS.PROFILE,
        JSON.stringify(nextProfile)
      );
    } catch {
      // Ignore
    }
    showToast("Profile Updated", `Cycle #${profileCycle}`);
  };

  // Change Password via /api/auth
  const handlePasswordSubmit = async (e: React.FormEvent) => {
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
      "crew-change-password",
      `${profile.email}|${newPassword.length}`,
      passwordCycle
    );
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
      setPasswordCycle((c) => c + 1);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Your password has been updated securely.");
      showToast("Password Updated Successfully");
    } catch {
      setPasswordError("Network error while updating password.");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Computed Dashboard Stats
  const stats = useMemo(() => {
    return {
      total: myRequests.length,
      pendingAssignments: myRequests.filter((r) => r.status === "Assigned")
        .length,
      inProgress: myRequests.filter((r) => r.status === "In Progress").length,
      onHold: myRequests.filter((r) => r.status === "On Hold").length,
      completed: myRequests.filter((r) => r.status === "Completed").length,
      overdue: myRequests.filter((r) => isOverdueTask(r)).length,
    };
  }, [myRequests]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const buildingOptions = useMemo(
    () => [
      "All buildings",
      ...Array.from(new Set(myRequests.map((r) => r.building))),
    ],
    [myRequests]
  );

  const filteredAssignedTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const todayMs = new Date(`${CREW_TODAY_ISO}T00:00:00Z`).getTime();

    const list = myRequests.filter((req) => {
      const matchSearch =
        !q ||
        req.id.toLowerCase().includes(q) ||
        req.title.toLowerCase().includes(q) ||
        req.building.toLowerCase().includes(q) ||
        req.location.toLowerCase().includes(q);

      const matchStatus =
        statusFilter === "All statuses"
          ? true
          : statusFilter === "Overdue"
          ? isOverdueTask(req)
          : statusFilter === "Pending Review"
          ? req.completionReport?.reviewStatus === "Pending Review"
          : req.status === statusFilter;

      const matchBuilding =
        buildingFilter === "All buildings" || req.building === buildingFilter;

      let matchAssignedDate = true;
      if (assignedDateFilter !== "All dates") {
        const ms = new Date(`${req.assignedDateIso}T00:00:00Z`).getTime();
        const diff = (todayMs - ms) / 86400000;
        if (assignedDateFilter === "Today") matchAssignedDate = diff <= 0;
        else if (assignedDateFilter === "Last 7 days")
          matchAssignedDate = diff <= 7;
      }

      let matchDeadline = true;
      if (deadlineFilter === "Overdue") matchDeadline = isOverdueTask(req);
      else if (deadlineFilter === "Due in 2 days") {
        const ms = new Date(`${req.expectedCompletionDate}T00:00:00Z`).getTime();
        const diff = (ms - todayMs) / 86400000;
        matchDeadline = diff >= 0 && diff <= 2;
      }

      return (
        matchSearch &&
        matchStatus &&
        matchBuilding &&
        matchAssignedDate &&
        matchDeadline
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "overdue") {
        return Number(isOverdueTask(b)) - Number(isOverdueTask(a));
      }
      if (sortBy === "deadline") {
        return a.expectedCompletionDate.localeCompare(
          b.expectedCompletionDate
        );
      }
      return b.assignedDateIso.localeCompare(a.assignedDateIso);
    });
  }, [
    myRequests,
    searchQuery,
    statusFilter,
    buildingFilter,
    assignedDateFilter,
    deadlineFilter,
    sortBy,
  ]);

  const workHistoryRecords = useMemo(() => {
    const todayMs = new Date(`${CREW_TODAY_ISO}T00:00:00Z`).getTime();
    return myRequests.filter((req) => {
      const isHistorical =
        req.status === "Completed" ||
        req.status === "Rejected" ||
        req.cancelledAssignment ||
        req.completionReport?.reviewStatus === "Rejected";
      if (!isHistorical) return false;

      const matchBuilding =
        historyBuildingFilter === "All buildings" ||
        req.building === historyBuildingFilter;

      const matchStatus =
        historyStatusFilter === "All statuses"
          ? true
          : historyStatusFilter === "Rejected Report"
          ? req.completionReport?.reviewStatus === "Rejected"
          : req.status === historyStatusFilter;

      let matchDate = true;
      if (historyDateFilter !== "All dates") {
        const dateStr =
          req.completionReport?.completionDate || req.assignedDateIso;
        const ms = new Date(`${dateStr}T00:00:00Z`).getTime();
        const diff = (todayMs - ms) / 86400000;
        if (historyDateFilter === "Last 7 days") matchDate = diff <= 7;
        else if (historyDateFilter === "Last 30 days") matchDate = diff <= 30;
      }

      return matchBuilding && matchStatus && matchDate;
    });
  }, [
    myRequests,
    historyBuildingFilter,
    historyStatusFilter,
    historyDateFilter,
  ]);

  const dashboardDerived = useMemo(() => {
    const todayMs = new Date(`${CREW_TODAY_ISO}T00:00:00Z`).getTime();
    const priorityRank: Record<CrewRepairRequest["priority"], number> = {
      Urgent: 0,
      High: 1,
      Medium: 2,
      Low: 3,
    };
    const activeQueue = myRequests
      .filter((r) => r.status !== "Completed" && r.status !== "Rejected")
      .sort((a, b) => {
        const oA = isOverdueTask(a) ? 0 : 1;
        const oB = isOverdueTask(b) ? 0 : 1;
        if (oA !== oB) return oA - oB;
        const pDiff = priorityRank[a.priority] - priorityRank[b.priority];
        if (pDiff !== 0) return pDiff;
        return a.expectedCompletionDate.localeCompare(b.expectedCompletionDate);
      });
    return {
      todayMs,
      activeQueue,
      nextUpTask: activeQueue[0] ?? null,
    };
  }, [myRequests]);

  const formatDueCountdown = (dueIso: string) => {
    const dueMs = new Date(`${dueIso}T00:00:00Z`).getTime();
    const diffDays = Math.round(
      (dueMs - dashboardDerived.todayMs) / 86400000
    );
    if (diffDays < 0) {
      const abs = Math.abs(diffDays);
      return `Overdue by ${abs} ${abs === 1 ? "day" : "days"}`;
    }
    if (diffDays === 0) return "Due today";
    if (diffDays === 1) return "Due tomorrow";
    return `Due in ${diffDays} days`;
  };

  const priorityBadgeStyle = (priority: CrewRepairRequest["priority"]) => {
    if (priority === "Urgent") return "bg-red-50 text-red-700 border-red-200";
    if (priority === "High")
      return "bg-orange-50 text-orange-700 border-orange-200";
    if (priority === "Medium")
      return "bg-amber-50 text-amber-800 border-amber-200";
    return "bg-slate-100 text-slate-600 border-slate-200";
  };

  const priorityStripe = (priority: CrewRepairRequest["priority"]) => {
    if (priority === "Urgent") return "border-l-4 border-l-red-600";
    if (priority === "High") return "border-l-4 border-l-orange-500";
    if (priority === "Medium") return "border-l-4 border-l-amber-400";
    return "border-l-4 border-l-slate-300";
  };

  const { activeQueue, nextUpTask } = dashboardDerived;
  const totalBar = Math.max(1, stats.total);
  const dashboardLanes: {
    title: string;
    status: CrewRequestStatus;
    dot: string;
  }[] = [
    { title: "Assigned", status: "Assigned", dot: "bg-blue-600" },
    { title: "In Progress", status: "In Progress", dot: "bg-amber-500" },
    { title: "On Hold", status: "On Hold", dot: "bg-orange-500" },
    { title: "Done", status: "Completed", dot: "bg-emerald-600" },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f4f7fb] text-slate-900">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ==================== LEFT SIDEBAR ==================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[252px] shrink-0 flex-col justify-between bg-[#162338] text-white transition-all duration-200 ease-in-out lg:static lg:translate-x-0 ${
          sidebarCollapsed ? "lg:w-[76px]" : "lg:w-[252px]"
        } ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          <div
            className={`flex items-center gap-3.5 px-5 pt-6 pb-5 border-b border-white/10 ${
              sidebarCollapsed ? "lg:justify-center lg:px-3" : ""
            }`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#162231] p-1.5 shadow-inner ring-1 ring-white/15">
              <Image
                src="/university-crest.png"
                alt="JDJS University Crest"
                width={38}
                height={38}
                className="h-full w-full object-contain rounded-lg"
              />
            </div>
            <div className={`min-w-0 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <p className="truncate text-[15px] font-bold tracking-tight text-white">
                JDJS University
              </p>
              <p className="truncate text-[11.5px] text-[#98b3c9] mt-0.5">
                Maintenance Staff Portal
              </p>
            </div>
          </div>

          <nav
            aria-label="Maintenance Staff Navigation"
            className={`flex-1 overflow-y-auto px-3 space-y-1 py-3 ${
              sidebarCollapsed ? "lg:pt-4 lg:px-2.5" : ""
            }`}
          >
            <div className={`px-3 pt-1 pb-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <p className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#8ea4c2]">
                MAIN MENU
              </p>
            </div>
            {(
              [
                { id: "dashboard", label: "Dashboard" },
                { id: "assigned", label: "My Assigned Tasks" },
                { id: "progress", label: "Task Progress" },
                { id: "history", label: "Work History" },
              ] as const
            ).map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  title={item.label}
                  className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] transition-all cursor-pointer ${
                    sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
                  } ${
                    active
                      ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                      : "border border-transparent text-[#c8d8e6] hover:bg-white/8 hover:text-white font-medium"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      active ? "bg-[#162338]" : "bg-[#d4a843]"
                    }`}
                  />
                  <span className={sidebarCollapsed ? "lg:hidden" : ""}>
                    {item.label}
                  </span>
                </button>
              );
            })}

            <div className={`px-3 pt-4 pb-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <p className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#8ea4c2]">
                ACCOUNT
              </p>
            </div>
            {(
              [
                { id: "profile", label: "My Profile" },
                { id: "settings", label: "Settings" },
              ] as const
            ).map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  title={item.label}
                  className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] transition-all cursor-pointer ${
                    sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
                  } ${
                    active
                      ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                      : "border border-transparent text-[#c8d8e6] hover:bg-white/8 hover:text-white font-medium"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      active ? "bg-[#162338]" : "bg-[#d4a843]"
                    }`}
                  />
                  <span className={sidebarCollapsed ? "lg:hidden" : ""}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Logout Footer */}
        <div
          className={`border-t border-white/10 p-4 ${
            sidebarCollapsed ? "lg:px-2.5" : ""
          }`}
        >
          <button
            type="button"
            onClick={onSignOut}
            className={`w-full flex items-center gap-3 px-2 py-2 rounded-lg text-[13.5px] font-medium text-[#c8d8e6] hover:bg-white/8 hover:text-white transition-colors cursor-pointer ${
              sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
            }`}
          >
            <span className="text-[#d4a843] font-bold">⎋</span>
            <span className={sidebarCollapsed ? "lg:hidden" : ""}>Logout</span>
          </button>
        </div>
      </aside>

      {/* ==================== MAIN RIGHT COLUMN ==================== */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            >
              ☰
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label="Toggle sidebar"
              className="hidden lg:inline-flex items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50/70 p-2 text-slate-600 hover:bg-slate-100 hover:text-[#162338] cursor-pointer"
            >
              ☰
            </button>
            <div>
              <p className="text-[10.5px] font-bold tracking-[0.18em] uppercase text-[#c89d3c]">
                JDJS UNIVERSITY
              </p>
              <p className="text-[16px] sm:text-[18px] font-bold tracking-tight text-[#162338] leading-tight">
                Maintenance Staff Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Notification Bell */}
            <div ref={notifPopoverRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifPopoverOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-[#162338] cursor-pointer"
              >
                🔔
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d97724] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifPopoverOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200/90 bg-white shadow-xl overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/60">
                    <span className="text-xs font-bold text-[#162338]">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setNotifications((prev) =>
                            prev.map((n) => ({ ...n, read: true }))
                          )
                        }
                        className="text-[11px] font-semibold text-[#162338] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {notifications.slice(0, 5).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifications((prev) =>
                            prev.map((item) =>
                              item.id === n.id ? { ...item, read: true } : item
                            )
                          );
                          const matched = myRequests.find(
                            (r) => r.id === n.requestId
                          );
                          if (matched) setSelectedRequest(matched);
                          else navigateTo("notifications");
                          setNotifPopoverOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 cursor-pointer ${
                          n.read ? "opacity-75" : "bg-[#f8fafc]"
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#162338] truncate">
                          {n.title}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                          {n.message}
                        </p>
                        <p className="text-[10.5px] text-slate-400 mt-0.5">
                          {n.requestId} · {n.time}
                        </p>
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-slate-100 p-2 text-center bg-slate-50/40">
                    <button
                      type="button"
                      onClick={() => navigateTo("notifications")}
                      className="text-xs font-semibold text-[#162338] hover:underline cursor-pointer"
                    >
                      View all notifications →
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-slate-200" />

            {/* Staff Profile Trigger */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotifPopoverOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eaf0f6] text-xs font-bold text-[#162338]">
                  {profile.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    profile.initials
                  )}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-[13.5px] font-semibold text-slate-800 leading-tight">
                    {profile.name}
                  </p>
                  <p className="text-[11px] text-slate-400 leading-tight mt-0.5">
                    {profile.role}
                  </p>
                </div>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-slate-200 bg-white py-2 px-2 shadow-xl z-50">
                  <button
                    type="button"
                    onClick={() => navigateTo("profile")}
                    className="w-full text-left rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo("settings")}
                    className="w-full text-left rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Settings
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full text-left rounded-xl px-3 py-2 text-xs font-semibold text-[#c94a4a] hover:bg-red-50 cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ==================== SCROLLABLE MAIN VIEWPORT ==================== */}
        <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden bg-[#f4f7fb]">
          <Image
            src="/campus-bg.jpg"
            alt="JDJS University Campus Background"
            fill
            sizes="100vw"
            className="object-cover object-center opacity-50 pointer-events-none select-none"
          />
          <div
            className="absolute inset-0 bg-white/75 backdrop-blur-[3px] pointer-events-none"
            aria-hidden="true"
          />

          <main
            ref={mainScrollRef}
            className="relative z-10 flex-1 overflow-y-auto p-6 sm:p-8"
          >
            {/* ==================== 1. DASHBOARD OVERVIEW ==================== */}
            {activeSection === "dashboard" && (
                  <div className="mx-auto max-w-6xl space-y-6">
                    {/* Hidden field photo upload input for quick task cards */}
                    <input
                      ref={quickPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        const targetId = quickPhotoTaskIdRef.current;
                        e.target.value = "";
                        quickPhotoTaskIdRef.current = null;
                        if (!file || !targetId) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result !== "string") return;
                          const dataUrl = reader.result;
                          const matched = myRequests.find(
                            (r) => r.id === targetId
                          );
                          if (!matched) return;
                          const { allowed, key } = registerIdempotentAction(
                            "quick-photo",
                            `${matched.id}|${file.name}`
                          );
                          if (!allowed) return;
                          // TODO: Persist uploaded field progress photo to backend storage endpoint
                          const updated: CrewRepairRequest = {
                            ...matched,
                            attachment: file.name,
                            attachmentUrl: dataUrl,
                            updatesTimeline: [
                              {
                                id: `UPD-${key}`,
                                timestamp: `${CREW_TODAY_ISO} · Photo Attached`,
                                updatedBy: profile.name,
                                status: matched.status,
                                note: `Uploaded field photo: ${file.name}`,
                              },
                              ...matched.updatesTimeline,
                            ],
                          };
                          setRequests((prev) =>
                            prev.map((r) => (r.id === matched.id ? updated : r))
                          );
                          syncCrossPortal(
                            updated,
                            `Field Photo Uploaded: ${matched.id}`,
                            `${profile.name} uploaded field photo "${file.name}" for ${matched.id}.`,
                            "status",
                            `Uploaded photo on ${matched.id}`,
                            "Status update",
                            key
                          );
                          showToast(
                            `Uploaded ${file.name}`,
                            `Attached to ${matched.id}`
                          );
                        };
                        reader.readAsDataURL(file);
                      }}
                      className="hidden"
                    />

                    {/* 1. "Next up" Hero */}
                    <div className="rounded-2xl border border-slate-200/85 bg-white/95 backdrop-blur-sm p-6 shadow-2xs space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#c89d3c]">
                            Next Up · Friday, December 11, 2026
                          </p>
                          <h1 className="mt-1 text-[24px] sm:text-[26px] font-bold tracking-tight text-[#162338]">
                            Maintenance Staff Dashboard
                          </h1>
                          <p className="mt-0.5 text-xs text-slate-500 font-mono">
                            Staff ID: {profile.universityId} · {profile.specialty}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigateTo("assigned")}
                          className="h-10 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
                        >
                          View My Assigned Tasks →
                        </button>
                      </div>

                      {nextUpTask ? (
                        <div
                          className={`rounded-2xl border border-slate-200 bg-[#f8fafc] p-5 ${priorityStripe(
                            nextUpTask.priority
                          )} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}
                        >
                          <div className="space-y-2 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#c89d3c]">
                                {nextUpTask.id}
                              </span>
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${priorityBadgeStyle(
                                  nextUpTask.priority
                                )}`}
                              >
                                {nextUpTask.priority}
                              </span>
                              <CrewStatusPill status={nextUpTask.status} />
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                  isOverdueTask(nextUpTask)
                                    ? "bg-red-100 text-red-700"
                                    : "bg-slate-200/80 text-slate-700"
                                }`}
                              >
                                {formatDueCountdown(
                                  nextUpTask.expectedCompletionDate
                                )}
                              </span>
                            </div>
                            <h2 className="text-lg font-bold text-[#162338]">
                              {nextUpTask.title}
                            </h2>
                            <p className="text-xs text-slate-600">
                              📍 {nextUpTask.location}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            {(nextUpTask.status === "Assigned" ||
                              nextUpTask.status === "On Hold") && (
                              <button
                                type="button"
                                onClick={() => handleStartRepair(nextUpTask)}
                                className="h-10 min-w-[108px] rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 text-xs font-semibold text-white cursor-pointer"
                              >
                                {nextUpTask.status === "On Hold"
                                  ? "Resume"
                                  : "Start"}
                              </button>
                            )}
                            {nextUpTask.status === "In Progress" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOnHoldModalRequest(nextUpTask);
                                    setOnHoldReasonDraft("");
                                    setOnHoldError(null);
                                  }}
                                  className="h-10 min-w-[108px] rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 px-4 text-xs font-semibold text-orange-700 cursor-pointer"
                                >
                                  Put on hold
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCompletionModalRequest(nextUpTask)
                                  }
                                  className="h-10 min-w-[118px] rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold text-white cursor-pointer"
                                >
                                  Mark complete
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedRequest(nextUpTask)}
                              className="h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 text-xs font-semibold text-[#162338] cursor-pointer"
                            >
                              Details
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 text-xs font-semibold text-emerald-800">
                          All assigned repair tasks are completed!
                        </div>
                      )}
                    </div>

                    {/* 2. Segmented Progress Bar + Clickable Filter Chips */}
                    <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-2xs space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Workload Breakdown ({stats.total} Total Assigned)
                        </p>
                        {stats.overdue > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setStatusFilter("Overdue");
                              navigateTo("assigned");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 hover:bg-red-100 px-3 py-1 text-xs font-bold text-red-700 cursor-pointer"
                          >
                            <span className="h-2 w-2 rounded-full bg-red-600" />
                            Overdue Tasks ({stats.overdue})
                          </button>
                        )}
                      </div>

                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                        {stats.pendingAssignments > 0 && (
                          <div
                            className="bg-blue-600 transition-all"
                            style={{
                              width: `${(stats.pendingAssignments / totalBar) * 100}%`,
                            }}
                            title={`Assigned: ${stats.pendingAssignments}`}
                          />
                        )}
                        {stats.inProgress > 0 && (
                          <div
                            className="bg-amber-500 transition-all"
                            style={{
                              width: `${(stats.inProgress / totalBar) * 100}%`,
                            }}
                            title={`In Progress: ${stats.inProgress}`}
                          />
                        )}
                        {stats.onHold > 0 && (
                          <div
                            className="bg-orange-500 transition-all"
                            style={{
                              width: `${(stats.onHold / totalBar) * 100}%`,
                            }}
                            title={`On Hold: ${stats.onHold}`}
                          />
                        )}
                        {stats.completed > 0 && (
                          <div
                            className="bg-emerald-600 transition-all"
                            style={{
                              width: `${(stats.completed / totalBar) * 100}%`,
                            }}
                            title={`Completed: ${stats.completed}`}
                          />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {[
                          {
                            label: "Total Assigned",
                            count: stats.total,
                            filter: "All statuses",
                            target: "assigned" as CrewNavSection,
                            dot: "bg-[#162338]",
                          },
                          {
                            label: "Pending Assignments",
                            count: stats.pendingAssignments,
                            filter: "Assigned",
                            target: "assigned" as CrewNavSection,
                            dot: "bg-blue-600",
                          },
                          {
                            label: "In Progress",
                            count: stats.inProgress,
                            filter: "In Progress",
                            target: "assigned" as CrewNavSection,
                            dot: "bg-amber-500",
                          },
                          {
                            label: "On Hold",
                            count: stats.onHold,
                            filter: "On Hold",
                            target: "assigned" as CrewNavSection,
                            dot: "bg-orange-500",
                          },
                          {
                            label: "Completed",
                            count: stats.completed,
                            filter: "Completed",
                            target: "history" as CrewNavSection,
                            dot: "bg-emerald-600",
                          },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => {
                              if (chip.target === "assigned") {
                                setStatusFilter(chip.filter);
                              } else {
                                setHistoryStatusFilter("Completed");
                              }
                              navigateTo(chip.target);
                            }}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#162338] cursor-pointer"
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${chip.dot}`}
                            />
                            <span>{chip.label}</span>
                            <span className="rounded-md bg-white px-1.5 py-0.5 text-[11px] font-bold text-[#162338]">
                              {chip.count}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 3. Task Board (Kanban Lanes) */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between px-1">
                        <div>
                          <h2 className="text-base font-bold text-[#162338]">
                            Today&apos;s Assigned &amp; Active Task Board
                          </h2>
                          <p className="text-xs text-slate-500">
                            Organized by repair stage with quick field notes and
                            photo uploads
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigateTo("assigned")}
                          className="text-xs font-semibold text-[#162338] hover:underline cursor-pointer"
                        >
                          See all →
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
                        {dashboardLanes.map((lane) => {
                          const laneTasks = myRequests.filter(
                            (r) => r.status === lane.status
                          );
                          return (
                            <div
                              key={lane.status}
                              className="min-w-0 overflow-hidden flex flex-col rounded-2xl border border-slate-200/85 bg-white/95 p-4 shadow-2xs space-y-3"
                            >
                              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 shrink-0">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${lane.dot}`}
                                  />
                                  <span className="truncate text-xs font-bold uppercase tracking-wider text-[#162338]">
                                    {lane.title}
                                  </span>
                                </div>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 shrink-0">
                                  {laneTasks.length}
                                </span>
                              </div>

                              {laneTasks.length === 0 ? (
                                <div className="flex-1 flex items-center justify-center py-8 text-center text-xs text-slate-400">
                                  No tasks in {lane.title}
                                </div>
                              ) : (
                                <div className="space-y-3 flex-1">
                                  {laneTasks.map((req) => {
                                    const overdue = isOverdueTask(req);
                                    return (
                                      <div
                                        key={req.id}
                                        className={`min-w-0 overflow-hidden flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs space-y-2.5 ${priorityStripe(
                                          req.priority
                                        )}`}
                                      >
                                        <div className="space-y-1.5 min-w-0">
                                          <div className="flex items-center justify-between gap-2 min-w-0">
                                            <span className="font-mono text-[11px] font-bold text-[#c89d3c] truncate">
                                              {req.id}
                                            </span>
                                            <span
                                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${priorityBadgeStyle(
                                                req.priority
                                              )}`}
                                            >
                                              {req.priority}
                                            </span>
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() =>
                                              setSelectedRequest(req)
                                            }
                                            className="block w-full min-h-[2.25rem] text-left text-xs font-bold text-[#162338] leading-snug line-clamp-2 hover:underline cursor-pointer"
                                          >
                                            {req.title}
                                          </button>

                                          <p className="text-[11px] text-slate-500 truncate">
                                            📍 {req.location}
                                          </p>

                                          <p
                                            className={`text-[11px] truncate ${
                                              overdue
                                                ? "font-bold text-red-600"
                                                : "text-slate-400"
                                            }`}
                                          >
                                            {overdue ? "Overdue: " : "Due: "}
                                            {req.expectedCompletionDate}
                                          </p>

                                          {(req.updatesTimeline.length > 0 ||
                                            req.attachmentUrl) && (
                                            <div className="flex items-center justify-between gap-2 min-w-0 text-[10.5px] text-slate-500">
                                              {req.updatesTimeline.length >
                                              0 ? (
                                                <span className="min-w-0 flex-1 truncate">
                                                  Latest:{" "}
                                                  {req.updatesTimeline[0].note}
                                                </span>
                                              ) : (
                                                <span className="flex-1" />
                                              )}
                                              {req.attachmentUrl && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setLightboxImage({
                                                      url: req.attachmentUrl!,
                                                      name:
                                                        req.attachment ||
                                                        req.title,
                                                    })
                                                  }
                                                  className="shrink-0 font-semibold text-[#162338] hover:underline cursor-pointer"
                                                >
                                                  View photo
                                                </button>
                                              )}
                                            </div>
                                          )}
                                        </div>

                                        {/* Aligned Action Footer */}
                                        <div className="pt-2.5 border-t border-slate-100 space-y-2">
                                          {req.status !== "Completed" ? (
                                            <>
                                              <div className="grid grid-cols-2 gap-1.5">
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setQuickNoteTaskId(
                                                      quickNoteTaskId === req.id
                                                        ? null
                                                        : req.id
                                                    );
                                                    setQuickNoteText("");
                                                  }}
                                                  className="h-8 w-full truncate rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2 text-[11px] font-semibold text-[#162338] cursor-pointer"
                                                >
                                                  + Add note
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    quickPhotoTaskIdRef.current =
                                                      req.id;
                                                    quickPhotoInputRef.current?.click();
                                                  }}
                                                  className="h-8 w-full truncate rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2 text-[11px] font-semibold text-[#162338] cursor-pointer"
                                                >
                                                  Upload photo
                                                </button>
                                              </div>
                                              {quickNoteTaskId === req.id && (
                                                <form
                                                  onSubmit={(e) => {
                                                    e.preventDefault();
                                                    if (!quickNoteText.trim())
                                                      return;
                                                    handleAddProgressNote(
                                                      req,
                                                      quickNoteText
                                                    );
                                                    setQuickNoteTaskId(null);
                                                    setQuickNoteText("");
                                                  }}
                                                  className="flex items-center gap-1.5 min-w-0"
                                                >
                                                  <input
                                                    type="text"
                                                    autoFocus
                                                    value={quickNoteText}
                                                    onChange={(e) =>
                                                      setQuickNoteText(
                                                        e.target.value
                                                      )
                                                    }
                                                    placeholder="Field note..."
                                                    className="min-w-0 flex-1 h-8 rounded-lg border border-slate-200 px-2.5 text-[11px]"
                                                  />
                                                  <button
                                                    type="submit"
                                                    className="shrink-0 h-8 rounded-lg bg-[#162338] px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                                                  >
                                                    Save
                                                  </button>
                                                </form>
                                              )}
                                            </>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setSelectedRequest(req)
                                              }
                                              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2 text-[11px] font-semibold text-[#162338] cursor-pointer"
                                            >
                                              View Report
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4. Upcoming Deadlines Strip + Recent Notifications */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-8 rounded-2xl border border-slate-200/85 bg-white p-5 shadow-2xs space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-bold text-[#162338]">
                            Upcoming Deadlines &amp; Workload
                          </h2>
                          <span className="text-xs text-slate-500">
                            {stats.pendingAssignments +
                              stats.inProgress +
                              stats.onHold}{" "}
                            active · {stats.overdue} overdue
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {activeQueue.slice(0, 3).map((req) => {
                            const overdue = isOverdueTask(req);
                            return (
                              <button
                                key={req.id}
                                type="button"
                                onClick={() => setSelectedRequest(req)}
                                className={`min-w-0 overflow-hidden rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                                  overdue
                                    ? "border-red-200 bg-red-50/70 hover:bg-red-50"
                                    : "border-slate-200 bg-slate-50/70 hover:bg-slate-100/70"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] font-bold text-[#c89d3c]">
                                    {req.id}
                                  </span>
                                  <span
                                    className={`text-[11px] font-bold ${
                                      overdue
                                        ? "text-red-700"
                                        : "text-slate-600"
                                    }`}
                                  >
                                    {formatDueCountdown(
                                      req.expectedCompletionDate
                                    )}
                                  </span>
                                </div>
                                <p className="mt-1 truncate text-xs font-bold text-[#162338]">
                                  {req.title}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                  {req.location}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="lg:col-span-4 rounded-2xl border border-slate-200/85 bg-white p-5 shadow-2xs space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-bold text-[#162338]">
                            Recent Notifications
                          </h2>
                          <button
                            type="button"
                            onClick={() => navigateTo("notifications")}
                            className="text-xs font-semibold text-[#162338] hover:underline cursor-pointer"
                          >
                            All alerts →
                          </button>
                        </div>
                        <div className="space-y-2">
                          {notifications.slice(0, 2).map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                const matched = myRequests.find(
                                  (r) => r.id === n.requestId
                                );
                                if (matched) setSelectedRequest(matched);
                              }}
                              className="w-full text-left rounded-xl border border-slate-200/80 px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                            >
                              <p className="font-semibold text-[#162338] truncate">
                                {n.title}
                              </p>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                {n.time}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
            )}

            {/* ==================== 2. MY ASSIGNED TASKS VIEW ==================== */}
            {activeSection === "assigned" && (
              <div className="mx-auto max-w-6xl space-y-6">
                <div className="rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    My Assigned Tasks
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Repair requests assigned exclusively to {profile.name} (
                    {profile.universityId}).
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                  <div className="flex flex-wrap items-center gap-3 px-6 py-4 border-b border-slate-100">
                    <div className="flex-1 min-w-[200px]">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by Request ID, issue title, or building..."
                        className="w-full h-9 rounded-xl border border-slate-200 px-3.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
                      />
                    </div>
                    <div className="w-40">
                      <CustomDropdown
                        compact
                        value={statusFilter}
                        onChange={setStatusFilter}
                        options={[
                          "All statuses",
                          "Assigned",
                          "In Progress",
                          "On Hold",
                          "Pending Review",
                          "Completed",
                          "Overdue",
                        ]}
                      />
                    </div>
                    <div className="w-40">
                      <CustomDropdown
                        compact
                        value={buildingFilter}
                        onChange={setBuildingFilter}
                        options={buildingOptions}
                      />
                    </div>
                    <div className="w-36">
                      <CustomDropdown
                        compact
                        value={assignedDateFilter}
                        onChange={setAssignedDateFilter}
                        options={["All dates", "Today", "Last 7 days"]}
                      />
                    </div>
                    <div className="w-36">
                      <CustomDropdown
                        compact
                        value={deadlineFilter}
                        onChange={setDeadlineFilter}
                        options={["All deadlines", "Due in 2 days", "Overdue"]}
                      />
                    </div>
                    <div className="w-44">
                      <CustomDropdown
                        compact
                        value={
                          sortBy === "newest"
                            ? "Sort: Newest"
                            : sortBy === "deadline"
                            ? "Sort: Nearest Deadline"
                            : "Sort: Overdue First"
                        }
                        onChange={(val) =>
                          setSortBy(
                            val.includes("Deadline")
                              ? "deadline"
                              : val.includes("Overdue")
                              ? "overdue"
                              : "newest"
                          )
                        }
                        options={[
                          "Sort: Newest",
                          "Sort: Nearest Deadline",
                          "Sort: Overdue First",
                        ]}
                      />
                    </div>
                  </div>

                  {filteredAssignedTasks.length === 0 ? (
                    <div className="py-16 text-center text-xs text-slate-400">
                      No assigned tasks match the selected filters.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50/90 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="py-3.5 pl-6 pr-4">REPAIR REQUEST</th>
                            <th className="py-3.5 px-4">LOCATION</th>
                            <th className="py-3.5 px-4">ASSIGNED / DUE</th>
                            <th className="py-3.5 px-4">STATUS</th>
                            <th className="py-3.5 pl-4 pr-6 text-right">
                              TASK ACTIONS
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {filteredAssignedTasks.map((req) => {
                            const previewUrl = getAttachmentPreviewUrl(
                              req.attachment,
                              req.attachmentUrl
                            );
                            const overdue = isOverdueTask(req);
                            return (
                              <tr
                                key={req.id}
                                className="hover:bg-slate-50/70 transition-colors"
                              >
                                <td className="py-4 pl-6 pr-4">
                                  <div className="flex items-center gap-3">
                                    {previewUrl && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setLightboxImage({
                                            url: previewUrl,
                                            name: req.attachment || req.title,
                                          })
                                        }
                                        className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 cursor-zoom-in"
                                      >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                          src={previewUrl}
                                          alt={req.title}
                                          className="h-full w-full object-cover"
                                        />
                                      </button>
                                    )}
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-[#c89d3c]">
                                          {req.id}
                                        </span>
                                        <p className="font-bold text-[#162338] text-[13.5px]">
                                          {req.title}
                                        </p>
                                        {overdue && (
                                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                            Overdue
                                          </span>
                                        )}
                                      </div>
                                      {req.adminInstructions && (
                                        <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-xs">
                                          Admin: {req.adminInstructions}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-4 px-4 text-xs text-slate-700 whitespace-nowrap">
                                  <p className="font-semibold text-[#162338]">
                                    {req.building}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    {req.floor} · {req.roomNumber}
                                  </p>
                                </td>
                                <td className="py-4 px-4 text-xs text-slate-600 whitespace-nowrap">
                                  <p>Assigned: {req.assignedDate}</p>
                                  <p
                                    className={`text-[11px] ${
                                      overdue
                                        ? "font-bold text-rose-700"
                                        : "text-slate-400"
                                    }`}
                                  >
                                    Due: {req.expectedCompletionDate}
                                  </p>
                                </td>
                                <td className="py-4 px-4 whitespace-nowrap">
                                  <div className="space-y-1">
                                    <CrewStatusPill status={req.status} />
                                    {req.completionReport?.reviewStatus ===
                                      "Pending Review" && (
                                      <p className="text-[10px] font-semibold text-amber-700">
                                        Pending Admin Verification
                                      </p>
                                    )}
                                  </div>
                                </td>
                                <td className="py-4 pl-4 pr-6 text-right align-middle">
                                  <div className="inline-flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedRequest(req)}
                                      className="inline-flex h-8 w-[104px] items-center justify-center rounded-lg border border-slate-200 bg-white text-[11.5px] font-semibold text-[#162338] hover:bg-slate-50 shadow-2xs whitespace-nowrap transition-colors cursor-pointer"
                                    >
                                      Details
                                    </button>
                                    {req.status === "Assigned" &&
                                      !req.acceptedByStaff && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleAcceptAssignment(req)
                                          }
                                          className="inline-flex h-8 w-[104px] items-center justify-center rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-[11.5px] font-semibold text-sky-700 shadow-2xs whitespace-nowrap transition-colors cursor-pointer"
                                        >
                                          Accept
                                        </button>
                                      )}
                                    {(req.status === "Assigned" ||
                                      req.status === "On Hold") && (
                                      <button
                                        type="button"
                                        onClick={() => handleStartRepair(req)}
                                        className="inline-flex h-8 w-[104px] items-center justify-center rounded-lg bg-[#162338] hover:bg-[#1f314d] text-[11.5px] font-semibold text-white shadow-2xs whitespace-nowrap transition-colors cursor-pointer"
                                      >
                                        {req.status === "On Hold"
                                          ? "Resume"
                                          : "Start Repair"}
                                      </button>
                                    )}
                                    {req.status === "In Progress" && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOnHoldModalRequest(req);
                                            setOnHoldReasonDraft("");
                                            setOnHoldError(null);
                                          }}
                                          className="inline-flex h-8 w-[104px] items-center justify-center rounded-lg border border-orange-200 bg-orange-50 hover:bg-orange-100 text-[11.5px] font-semibold text-orange-700 shadow-2xs whitespace-nowrap transition-colors cursor-pointer"
                                        >
                                          On Hold
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setCompletionModalRequest(req)
                                          }
                                          className="inline-flex h-8 w-[104px] items-center justify-center rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11.5px] font-semibold text-white shadow-2xs whitespace-nowrap transition-colors cursor-pointer"
                                        >
                                          Complete
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== 3. TASK PROGRESS VIEW ==================== */}
            {activeSection === "progress" && (
              <div className="mx-auto max-w-5xl space-y-6">
                <div className="rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Task Progress
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Update repair progress, record on-hold delays, and submit
                    completion reports for verification.
                  </p>
                </div>

                <div className="space-y-4">
                  {myRequests
                    .filter(
                      (r) =>
                        r.status === "Assigned" ||
                        r.status === "In Progress" ||
                        r.status === "On Hold"
                    )
                    .map((req) => {
                      const previewUrl = getAttachmentPreviewUrl(
                        req.attachment,
                        req.attachmentUrl
                      );
                      return (
                      <div
                        key={req.id}
                        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                          <div className="flex items-start gap-3.5 min-w-0">
                            {previewUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    url: previewUrl,
                                    name: req.attachment || req.title,
                                  })
                                }
                                title="Click to zoom attached problem photo"
                                className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-2xs hover:ring-2 hover:ring-[#d4a843] transition-all cursor-zoom-in"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={previewUrl}
                                  alt={req.attachment || req.title}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-[#c89d3c]">
                                  {req.id}
                                </span>
                                <h2 className="text-base font-bold text-[#162338]">
                                  {req.title}
                                </h2>
                                <CrewStatusPill status={req.status} />
                              </div>
                              <p className="text-xs text-slate-500 mt-1">
                                {req.location} · Due {req.expectedCompletionDate}
                              </p>
                              {req.attachment && (
                                <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                                  Attachment: {req.attachment}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {(req.status === "Assigned" ||
                              req.status === "On Hold") && (
                              <button
                                type="button"
                                onClick={() => handleStartRepair(req)}
                                className="h-9 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                              >
                                {req.status === "On Hold"
                                  ? "Resume Repair"
                                  : "Start Repair"}
                              </button>
                            )}
                            {req.status === "In Progress" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOnHoldModalRequest(req);
                                    setOnHoldReasonDraft("");
                                    setOnHoldError(null);
                                  }}
                                  className="h-9 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 px-4 text-xs font-semibold text-orange-700 whitespace-nowrap cursor-pointer"
                                >
                                  Put On Hold
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCompletionModalRequest(req)}
                                  className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                                >
                                  Submit Completion Report
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedRequest(req)}
                              className="h-9 rounded-xl border border-slate-200 hover:bg-slate-50 px-4 text-xs font-semibold text-[#162338] whitespace-nowrap cursor-pointer"
                            >
                              Full Details
                            </button>
                          </div>
                        </div>

                        {req.onHoldReason && (
                          <div className="rounded-xl border border-orange-200 bg-orange-50/70 px-3.5 py-2.5 text-xs text-orange-900">
                            <span className="font-bold">On Hold Reason:</span>{" "}
                            {req.onHoldReason}
                          </div>
                        )}

                        {req.updatesTimeline.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                              Latest Updates
                            </p>
                            {req.updatesTimeline.slice(0, 2).map((u) => (
                              <div
                                key={u.id}
                                className="rounded-xl bg-slate-50 px-3.5 py-2 text-xs"
                              >
                                <p className="font-semibold text-[#162338]">
                                  {u.note}
                                </p>
                                <p className="text-[10.5px] text-slate-400 mt-0.5">
                                  {u.updatedBy} · {u.timestamp}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* ==================== 4. WORK HISTORY VIEW (READ-ONLY) ==================== */}
            {activeSection === "history" && (
              <div className="mx-auto max-w-6xl space-y-6">
                <div className="rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Work History
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Read-only archive of completed repairs, cancelled
                    assignments, and reviewed completion reports.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                  <div className="flex flex-wrap items-center gap-3 px-6 py-4 border-b border-slate-100">
                    <div className="w-40">
                      <CustomDropdown
                        compact
                        value={historyDateFilter}
                        onChange={setHistoryDateFilter}
                        options={["All dates", "Last 7 days", "Last 30 days"]}
                      />
                    </div>
                    <div className="w-44">
                      <CustomDropdown
                        compact
                        value={historyBuildingFilter}
                        onChange={setHistoryBuildingFilter}
                        options={buildingOptions}
                      />
                    </div>
                    <div className="w-44">
                      <CustomDropdown
                        compact
                        value={historyStatusFilter}
                        onChange={setHistoryStatusFilter}
                        options={[
                          "All statuses",
                          "Completed",
                          "Rejected",
                          "Rejected Report",
                        ]}
                      />
                    </div>
                  </div>

                  {workHistoryRecords.length === 0 ? (
                    <div className="py-16 text-center text-xs text-slate-400">
                      No historical repair records match your filters.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {workHistoryRecords.map((req) => (
                        <div
                          key={req.id}
                          className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#c89d3c]">
                                {req.id}
                              </span>
                              <p className="text-sm font-bold text-[#162338]">
                                {req.title}
                              </p>
                              <CrewStatusPill status={req.status} />
                            </div>
                            <p className="text-xs text-slate-500">
                              {req.location} · Completion Date:{" "}
                              {req.completionReport?.completionDate ||
                                req.expectedCompletionDate}
                            </p>
                            {req.completionReport && (
                              <p className="text-xs text-slate-600">
                                {req.completionReport.workPerformed}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedRequest(req)}
                            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#162338] hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
                          >
                            View Report (Read-Only)
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== 5. NOTIFICATIONS VIEW ==================== */}
            {activeSection === "notifications" && (
              <div className="mx-auto max-w-5xl space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                  <div>
                    <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                      Notifications
                    </h1>
                    <p className="mt-0.5 text-sm text-slate-600">
                      Task assignments, deadline alerts, admin instructions, and
                      completion reviews.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNotifTabFilter("all")}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                        notifTabFilter === "all"
                          ? "bg-[#162338] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      All ({notifications.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotifTabFilter("unread")}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                        notifTabFilter === "unread"
                          ? "bg-[#162338] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      Unread ({unreadCount})
                    </button>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setNotifications((prev) =>
                            prev.map((n) => ({ ...n, read: true }))
                          )
                        }
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#162338] cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs divide-y divide-slate-100 overflow-hidden">
                  {notifications
                    .filter((n) =>
                      notifTabFilter === "unread" ? !n.read : true
                    )
                    .map((n) => (
                      <div
                        key={n.id}
                        className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          n.read ? "bg-white" : "bg-[#f8fafc]"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            {!n.read && (
                              <span className="h-2 w-2 rounded-full bg-[#d4a843]" />
                            )}
                            <span className="rounded-md bg-[#eaf0f6] px-2 py-0.5 text-[10px] font-bold uppercase text-[#162338]">
                              {n.type}
                            </span>
                            <p className="text-sm font-bold text-[#162338]">
                              {n.title}
                            </p>
                          </div>
                          <p className="text-xs text-slate-600">{n.message}</p>
                          <p className="text-[11px] text-slate-400">
                            {n.requestId} · {n.time}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() =>
                                setNotifications((prev) =>
                                  prev.map((item) =>
                                    item.id === n.id
                                      ? { ...item, read: true }
                                      : item
                                  )
                                )
                              }
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer"
                            >
                              Mark read
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setNotifications((prev) =>
                                prev.map((item) =>
                                  item.id === n.id
                                    ? { ...item, read: true }
                                    : item
                                )
                              );
                              const matched = myRequests.find(
                                (r) => r.id === n.requestId
                              );
                              if (matched) setSelectedRequest(matched);
                            }}
                            className="rounded-lg bg-[#162338] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Open Task →
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* ==================== 6. MY PROFILE VIEW ==================== */}
            {activeSection === "profile" && (
              <div className="mx-auto max-w-4xl space-y-6">
                <div className="rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    My Profile
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    View your University ID and role details, or update your
                    permitted personal information.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => crewAvatarInputRef.current?.click()}
                        className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#d4a843] text-lg font-bold text-[#162338] cursor-pointer"
                      >
                        {profile.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={profile.avatarUrl}
                            alt={profile.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          profile.initials
                        )}
                      </button>
                      <div>
                        <h2 className="text-lg font-bold text-[#162338]">
                          {profile.name}
                        </h2>
                        <p className="text-xs text-slate-500">
                          {profile.role} · {profile.department}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#162338]">
                            {profile.universityId}
                          </span>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                            {profile.accountStatus}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => crewAvatarInputRef.current?.click()}
                      className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-4 py-2 text-xs font-semibold text-[#162338] cursor-pointer self-start sm:self-auto"
                    >
                      Change Profile Picture
                    </button>
                    <input
                      ref={crewAvatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === "string") {
                            const updated = {
                              ...profile,
                              avatarUrl: reader.result,
                            };
                            setProfile(updated);
                            localStorage.setItem(
                              CREW_STORAGE_KEYS.PROFILE,
                              JSON.stringify(updated)
                            );
                            showToast("Profile Picture Updated");
                          }
                        };
                        reader.readAsDataURL(file);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </div>

                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#162338] mb-1">
                          University ID (Read-Only)
                        </label>
                        <input
                          type="text"
                          disabled
                          value={profile.universityId}
                          className="w-full h-10 rounded-xl border border-slate-200 bg-slate-100 px-3.5 text-xs font-mono text-slate-600 cursor-not-allowed"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#162338] mb-1">
                          Department &amp; Role (Read-Only)
                        </label>
                        <input
                          type="text"
                          disabled
                          value={`${profile.department} (${profile.role})`}
                          className="w-full h-10 rounded-xl border border-slate-200 bg-slate-100 px-3.5 text-xs text-slate-600 cursor-not-allowed"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#162338] mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          required
                          value={profileDraft.name}
                          onChange={(e) =>
                            setProfileDraft({
                              ...profileDraft,
                              name: e.target.value,
                            })
                          }
                          className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#162338] mb-1">
                          Specialization
                        </label>
                        <input
                          type="text"
                          value={profileDraft.specialty}
                          onChange={(e) =>
                            setProfileDraft({
                              ...profileDraft,
                              specialty: e.target.value,
                            })
                          }
                          className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#162338] mb-1">
                          Contact Email
                        </label>
                        <input
                          type="email"
                          required
                          value={profileDraft.email}
                          onChange={(e) =>
                            setProfileDraft({
                              ...profileDraft,
                              email: e.target.value,
                            })
                          }
                          className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#162338] mb-1">
                          Contact Number
                        </label>
                        <input
                          type="text"
                          value={profileDraft.phone}
                          onChange={(e) =>
                            setProfileDraft({
                              ...profileDraft,
                              phone: e.target.value,
                            })
                          }
                          className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Save Profile Changes
                      </button>
                    </div>
                  </form>
                </div>

                <AccountDeactivationCard
                  roleLabel="Maintenance Staff"
                  accountName={profile.name}
                  accountEmail={profile.email}
                  onConfirmDeactivate={onSignOut}
                />
              </div>
            )}

            {/* ==================== 7. SETTINGS VIEW ==================== */}
            {activeSection === "settings" && (
              <div className="mx-auto max-w-4xl space-y-6">
                <div className="rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Settings
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Manage your personal notification preferences and account
                    password.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs space-y-4">
                  <h2 className="text-base font-bold text-[#162338]">
                    Notification Preferences
                  </h2>
                  {[
                    {
                      key: "assignmentAlerts" as const,
                      label: "Notify me when a new repair task is assigned",
                    },
                    {
                      key: "overdueAlerts" as const,
                      label: "Notify me when a deadline is approaching or overdue",
                    },
                    {
                      key: "emailAlerts" as const,
                      label: "Receive email notifications for admin feedback",
                    },
                    {
                      key: "pushAlerts" as const,
                      label: "Enable real-time portal alert badges",
                    },
                  ].map((pref) => (
                    <label
                      key={pref.key}
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 px-4 py-3 text-xs cursor-pointer"
                    >
                      <span className="font-medium text-slate-700">
                        {pref.label}
                      </span>
                      <input
                        type="checkbox"
                        checked={profile[pref.key]}
                        onChange={(e) => {
                          const updated = {
                            ...profile,
                            [pref.key]: e.target.checked,
                          };
                          setProfile(updated);
                          localStorage.setItem(
                            CREW_STORAGE_KEYS.PROFILE,
                            JSON.stringify(updated)
                          );
                          showToast("Notification Preference Saved");
                        }}
                        className="h-4 w-4 accent-[#162338]"
                      />
                    </label>
                  ))}
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#162338]">
                      Change Password
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowPasswords((prev) => !prev)}
                      className="text-xs font-semibold text-slate-500 hover:text-[#162338] cursor-pointer"
                    >
                      {showPasswords ? "Hide" : "Show"}
                    </button>
                  </div>
                  <form onSubmit={handlePasswordSubmit} className="space-y-4">
                    {passwordError && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                        {passwordError}
                      </div>
                    )}
                    {passwordSuccess && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
                        {passwordSuccess}
                      </div>
                    )}
                    <input
                      type={showPasswords ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input
                        type={showPasswords ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (min 6 chars)"
                        className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm"
                      />
                      <input
                        type={showPasswords ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                        className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isUpdatingPassword}
                        className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                      >
                        {isUpdatingPassword ? "Updating..." : "Update Password"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* ==================== MODAL: TASK DETAILS (SECTIONS A-E) ==================== */}
      {selectedRequest && taskModalMinimized && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border border-[#d4a843]/40 bg-[#162338] px-4 py-3 text-white shadow-2xl max-w-md">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#e5a93c]">
                {selectedRequest.id}
              </span>
              <CrewStatusPill status={selectedRequest.status} />
            </div>
            <p className="mt-0.5 truncate text-xs font-semibold text-white">
              {selectedRequest.title}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTaskModalMinimized(false)}
            className="rounded-lg bg-[#d4a843] px-3 py-1.5 text-xs font-bold text-[#162338] hover:bg-[#e5b84f] cursor-pointer shrink-0"
          >
            Expand
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedRequest(null);
              setTaskModalMinimized(false);
            }}
            aria-label="Close minimized task"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {selectedRequest && !taskModalMinimized && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setSelectedRequest(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-[#f4f7fb] shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Clean Header */}
            <div className="flex items-start justify-between gap-4 bg-white px-6 py-4 border-b border-slate-200/80 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#c89d3c]">
                    {selectedRequest.id}
                  </span>
                  <CrewStatusPill status={selectedRequest.status} />
                </div>
                <h3 className="text-xl font-bold text-[#162338] mt-1 leading-snug">
                  {selectedRequest.title}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const anyOpen = Object.values(collapsedTaskSections).some(
                      (v) => !v
                    );
                    setCollapsedTaskSections({
                      A: anyOpen,
                      B: anyOpen,
                      C: anyOpen,
                      D: anyOpen,
                      E: anyOpen,
                    });
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer"
                >
                  {Object.values(collapsedTaskSections).some((v) => !v)
                    ? "Collapse All"
                    : "Expand All"}
                </button>
                <button
                  type="button"
                  onClick={() => setTaskModalMinimized(true)}
                  title="Minimize window"
                  aria-label="Minimize window"
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  —
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRequest(null);
                    setTaskModalMinimized(false);
                  }}
                  title="Close window"
                  aria-label="Close window"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {/* A. Request Information */}
              <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleTaskSection("A")}
                  className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#162338]">
                    A. Request Information
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    {collapsedTaskSections.A ? "▸ Show" : "▾ Hide"}
                  </span>
                </button>
                {!collapsedTaskSections.A && (
                  <div className="px-5 pb-5 pt-1 space-y-3 border-t border-slate-100">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] pt-2">
                      <div>
                        <span className="text-slate-500">Submitted:</span>{" "}
                        <span className="font-semibold text-[#162338]">
                          {selectedRequest.dateSubmitted}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Requester:</span>{" "}
                        <span className="font-semibold text-[#162338]">
                          {selectedRequest.submittedBy}
                        </span>
                      </div>
                    </div>
                    <div className="pt-2.5 border-t border-slate-100 text-[13.5px] leading-relaxed text-slate-700">
                      <MarkdownRenderer
                        content={selectedRequest.descriptionMarkdown}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* B. Location Information */}
              <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleTaskSection("B")}
                  className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#162338]">
                    B. Location Information
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    {collapsedTaskSections.B ? "▸ Show" : "▾ Hide"}
                  </span>
                </button>
                {!collapsedTaskSections.B && (
                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
                      <div>
                        <p className="text-[11px] text-slate-500">Building</p>
                        <p className="font-bold text-[#162338] mt-0.5">
                          {selectedRequest.building}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Floor</p>
                        <p className="font-bold text-[#162338] mt-0.5">
                          {selectedRequest.floor}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Room Number</p>
                        <p className="font-bold text-[#162338] mt-0.5">
                          {selectedRequest.roomNumber}
                        </p>
                      </div>
                    </div>
                    {selectedRequest.specificLocationDetails && (
                      <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-600">
                        <span className="font-semibold text-[#162338]">
                          Specific Details:
                        </span>{" "}
                        {selectedRequest.specificLocationDetails}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* C. Supporting Evidence & Admin Instructions */}
              <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleTaskSection("C")}
                  className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#162338]">
                    C. Supporting Evidence &amp; Administrator Instructions
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    {collapsedTaskSections.C ? "▸ Show" : "▾ Hide"}
                  </span>
                </button>
                {!collapsedTaskSections.C && (
                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3">
                    {selectedRequest.adminInstructions && (
                      <div className="rounded-lg bg-amber-50/80 border border-amber-200/80 px-4 py-3 text-[13px] leading-relaxed text-amber-950">
                        <span className="font-bold">Admin Instructions:</span>{" "}
                        {selectedRequest.adminInstructions}
                      </div>
                    )}
                    {(() => {
                      const url = getAttachmentPreviewUrl(
                        selectedRequest.attachment,
                        selectedRequest.attachmentUrl
                      );
                      if (!url) return null;
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              url,
                              name:
                                selectedRequest.attachment ||
                                selectedRequest.title,
                            })
                          }
                          className="block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 cursor-zoom-in"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={selectedRequest.title}
                            className="max-h-52 w-full object-contain"
                          />
                        </button>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* D. Assignment Information & Previous Updates */}
              <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleTaskSection("D")}
                  className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#162338]">
                    D. Assignment Information &amp; Timeline
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    {collapsedTaskSections.D ? "▸ Show" : "▾ Hide"}
                  </span>
                </button>
                {!collapsedTaskSections.D && (
                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
                      <div>
                        <p className="text-[11px] text-slate-500">
                          Assigned Date
                        </p>
                        <p className="font-semibold text-[#162338] mt-0.5">
                          {selectedRequest.assignedDate}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">
                          Assigned Admin
                        </p>
                        <p className="font-semibold text-[#162338] mt-0.5">
                          {selectedRequest.assignedAdmin}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">
                          Expected Completion
                        </p>
                        <p className="font-semibold text-[#162338] mt-0.5">
                          {selectedRequest.expectedCompletionDate}
                        </p>
                      </div>
                    </div>
                    {selectedRequest.updatesTimeline.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-slate-100">
                        {selectedRequest.updatesTimeline.map((u) => (
                          <div
                            key={u.id}
                            className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-700"
                          >
                            <span className="font-semibold text-[#162338]">
                              [{u.status}]
                            </span>{" "}
                            {u.note}{" "}
                            <span className="text-[11px] text-slate-400">
                              — {u.updatedBy} ({u.timestamp})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Submitted Completion Report (Read-Only Summary if exists) */}
              {selectedRequest.completionReport && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-2 text-[13px] leading-relaxed">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-[#162338]">
                      Submitted Completion Report
                    </p>
                    <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      {selectedRequest.completionReport.reviewStatus}
                    </span>
                  </div>
                  <p>
                    <span className="font-semibold">Work Performed:</span>{" "}
                    {selectedRequest.completionReport.workPerformed}
                  </p>
                  <p>{selectedRequest.completionReport.completionDescription}</p>
                  {selectedRequest.completionReport.rejectionReason && (
                    <p className="text-rose-700 font-semibold">
                      Admin Rejection Reason:{" "}
                      {selectedRequest.completionReport.rejectionReason}
                    </p>
                  )}
                </div>
              )}

              {/* E. Task Actions (hidden on Completed/Rejected historical records) */}
              {selectedRequest.status !== "Completed" &&
                selectedRequest.status !== "Rejected" && (
                  <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleTaskSection("E")}
                      className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#162338]">
                        E. Task Actions
                      </span>
                      <span className="text-xs font-bold text-slate-400">
                        {collapsedTaskSections.E ? "▸ Show" : "▾ Hide"}
                      </span>
                    </button>
                    {!collapsedTaskSections.E && (
                      <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={progressNoteDraft}
                            onChange={(e) =>
                              setProgressNoteDraft(e.target.value)
                            }
                            placeholder="Add a repair progress update note..."
                            className="flex-1 h-10 rounded-xl border border-slate-200 px-3.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleAddProgressNote(
                                selectedRequest,
                                progressNoteDraft
                              )
                            }
                            className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-4 text-xs font-semibold text-[#162338] cursor-pointer"
                          >
                            Update Progress
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {selectedRequest.status === "Assigned" &&
                            !selectedRequest.acceptedByStaff && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleAcceptAssignment(selectedRequest)
                                }
                                className="h-9 rounded-xl bg-sky-600 hover:bg-sky-700 px-4 text-xs font-semibold text-white cursor-pointer"
                              >
                                Accept Assignment
                              </button>
                            )}
                          {(selectedRequest.status === "Assigned" ||
                            selectedRequest.status === "On Hold") && (
                            <button
                              type="button"
                              onClick={() => handleStartRepair(selectedRequest)}
                              className="h-9 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 text-xs font-semibold text-white cursor-pointer"
                            >
                              {selectedRequest.status === "On Hold"
                                ? "Resume Repair"
                                : "Start Repair"}
                            </button>
                          )}
                          {selectedRequest.status === "In Progress" && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setOnHoldModalRequest(selectedRequest);
                                  setOnHoldReasonDraft("");
                                  setOnHoldError(null);
                                }}
                                className="h-9 rounded-xl bg-orange-600 hover:bg-orange-700 px-4 text-xs font-semibold text-white cursor-pointer"
                              >
                                Put On Hold
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setCompletionModalRequest(selectedRequest)
                                }
                                className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold text-white cursor-pointer"
                              >
                                Submit Completion Report
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: PUT ON HOLD ==================== */}
      {onHoldModalRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-2xs"
          onClick={() => setOnHoldModalRequest(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[#162338]">
              Put Task On Hold ({onHoldModalRequest.id})
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Provide a required reason (e.g., unavailable materials, equipment
              issues, or inaccessible room). The Administrator will be notified.
            </p>
            <form onSubmit={handleConfirmOnHold} className="mt-4 space-y-4">
              {onHoldError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {onHoldError}
                </p>
              )}
              <textarea
                rows={3}
                required
                value={onHoldReasonDraft}
                onChange={(e) => setOnHoldReasonDraft(e.target.value)}
                placeholder="Reason for placing task on hold..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOnHoldModalRequest(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-orange-600 hover:bg-orange-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm On Hold
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: REPAIR COMPLETION REPORT ==================== */}
      {completionModalRequest && (
        <CrewCompletionModal
          request={completionModalRequest}
          staffName={profile.name}
          onClose={() => setCompletionModalRequest(null)}
          onSubmitReport={handleSubmitCompletionReport}
        />
      )}

      {/* ==================== LIGHTBOX ==================== */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-4xl w-full rounded-2xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2 pb-2.5">
              <p className="text-xs font-bold text-[#162338] truncate">
                {lightboxImage.name}
              </p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1 text-xs font-semibold text-[#162338] cursor-pointer"
              >
                Close
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage.url}
              alt={lightboxImage.name}
              className="max-h-[78vh] w-full rounded-xl object-contain bg-slate-50"
            />
          </div>
        </div>
      )}

      {/* ==================== TOAST ==================== */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl bg-[#162338] text-white px-4 py-3.5 shadow-2xl border border-white/15 flex items-start gap-3"
        >
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e5a93c] text-[#162338] text-xs font-bold">
            ✓
          </span>
          <div className="text-xs">
            <p className="font-bold text-white">{toast.title}</p>
            {toast.subtitle && (
              <p className="mt-0.5 text-[11px] text-slate-300 font-mono">
                {toast.subtitle}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
