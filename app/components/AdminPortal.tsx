"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import Image from "next/image";
import {
  AdminNavSection,
  AdminRepairStatus,
  AdminNotification,
  AdminAccountRecord,
  StudentUser,
  CampusLocationCard,
  MaintenanceStaffMember,
  ActivityLogEntry,
  AdminRepairRequest,
  INITIAL_STUDENTS,
  INITIAL_LOCATIONS,
  INITIAL_STAFF,
  STAFF_SPECIALTIES,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_ADMIN_REQUESTS,
  INITIAL_ADMIN_NOTIFICATIONS,
  INITIAL_ADMIN_ACCOUNTS,
} from "../types/admin";
import {
  createIdempotencyKey,
  getAttachmentPreviewUrl,
} from "../types/repair";
import CustomDropdown from "./CustomDropdown";
import { MarkdownRenderer } from "./MarkdownRenderer";
import AdminAnalyticsView from "./AdminAnalyticsView";
import AccountDeactivationCard from "./AccountDeactivationCard";

interface AdminPortalProps {
  initialSection?: AdminNavSection;
  onSignOut: () => void;
}

const ADMIN_STORAGE_KEYS = {
  STUDENTS: "jdjs_admin_students_v1",
  LOCATIONS: "jdjs_admin_locations_v1",
  STAFF: "jdjs_admin_staff_v2",
  LOGS: "jdjs_admin_logs_v1",
  REQUESTS: "jdjs_admin_requests_v1",
  NOTIFICATIONS: "jdjs_admin_notifications_v1",
  ACCOUNTS: "jdjs_admin_accounts_v1",
  PREFS: "jdjs_admin_prefs_v1",
  PROFILE: "jdjs_admin_profile_v1",
  LEDGER: "jdjs_admin_idempotency_ledger_v1",
};

const ALL_REPAIR_STATUSES: AdminRepairStatus[] = [
  "Pending",
  "Approved",
  "Assigned",
  "In Progress",
  "On Hold",
  "Completed",
  "Rejected",
];

const TODAY_ISO = "2026-12-11";

function RepairStatusPill({ status }: { status: AdminRepairStatus }) {
  const map: Record<AdminRepairStatus, string> = {
    Pending: "bg-slate-100 text-slate-700 border-slate-200/80",
    Approved: "bg-teal-50 text-teal-700 border-teal-200/80",
    Assigned: "bg-blue-50 text-blue-700 border-blue-200/80",
    "In Progress": "bg-amber-50 text-amber-800 border-amber-200/80",
    "On Hold": "bg-orange-50 text-orange-700 border-orange-200/80",
    Completed: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    Rejected: "bg-red-50 text-red-700 border-red-200/80",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
        map[status] ?? map.Pending
      }`}
    >
      {status}
    </span>
  );
}

export default function AdminPortal({
  initialSection = "dashboard",
  onSignOut,
}: AdminPortalProps) {
  const [activeSection, setActiveSection] =
    useState<AdminNavSection>(initialSection);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notifPopoverRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const adminAvatarInputRef = useRef<HTMLInputElement>(null);

  // Admin user profile state
  const [adminProfile, setAdminProfile] = useState<{
    name: string;
    initials: string;
    role: string;
    systemTitle: string;
    email: string;
    department: string;
    phone: string;
    avatarUrl?: string;
  }>(() => {
    const fallback: {
      name: string;
      initials: string;
      role: string;
      systemTitle: string;
      email: string;
      department: string;
      phone: string;
      avatarUrl?: string;
    } = {
      name: "Maria Lopez",
      initials: "ML",
      role: "Administrator",
      systemTitle: "System Administrator",
      email: "maria.lopez@jdjs.edu",
      department: "Campus Facilities & Operations Administration",
      phone: "+63 (02) 8555-0194",
    };
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(ADMIN_STORAGE_KEYS.PROFILE);
        if (saved)
          return { ...fallback, ...(JSON.parse(saved) as Partial<typeof fallback>) };
      } catch {
        // Ignore storage error
      }
    }
    return fallback;
  });

  // Core Admin Data State (lazy hydrated)
  const [students, setStudents] = useState<StudentUser[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(ADMIN_STORAGE_KEYS.STUDENTS);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // Ignore
      }
    }
    return INITIAL_STUDENTS;
  });

  const [locations, setLocations] = useState<CampusLocationCard[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(ADMIN_STORAGE_KEYS.LOCATIONS);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // Ignore
      }
    }
    return INITIAL_LOCATIONS;
  });

  const [staffList, setStaffList] = useState<MaintenanceStaffMember[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(ADMIN_STORAGE_KEYS.STAFF);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // Ignore
      }
    }
    return INITIAL_STAFF;
  });

  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(ADMIN_STORAGE_KEYS.LOGS);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // Ignore
      }
    }
    return INITIAL_ACTIVITY_LOGS;
  });

  const [repairRequests, setRepairRequests] = useState<AdminRepairRequest[]>(
    () => {
      if (typeof window !== "undefined") {
        try {
          const saved = localStorage.getItem(ADMIN_STORAGE_KEYS.REQUESTS);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              const fallbackById = new Map(
                INITIAL_ADMIN_REQUESTS.map((r) => [r.id, r])
              );
              return parsed.map((req: AdminRepairRequest) => {
                if (req.attachment || req.attachmentUrl) return req;
                const base = fallbackById.get(req.id);
                return base?.attachment
                  ? { ...req, attachment: base.attachment }
                  : req;
              });
            }
          }
        } catch {
          // Ignore
        }
      }
      return INITIAL_ADMIN_REQUESTS;
    }
  );

  // Dashboard Empty-State Preview toggle
  const [showEmptyDashboardState, setShowEmptyDashboardState] = useState(false);

  // Dashboard / Reports Filter state
  const [dashStatusFilter, setDashStatusFilter] = useState("All statuses");
  const [dashLocationFilter, setDashLocationFilter] = useState("All locations");
  const [dashStaffFilter, setDashStaffFilter] = useState("All staff");
  const [reportSearchQuery, setReportSearchQuery] = useState("");
  const [reportDateFilter, setReportDateFilter] = useState("All dates");
  const [showArchivedRequests, setShowArchivedRequests] = useState(false);

  // Notifications state
  const [adminNotifications, setAdminNotifications] = useState<
    AdminNotification[]
  >(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(ADMIN_STORAGE_KEYS.NOTIFICATIONS);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // Ignore
      }
    }
    return INITIAL_ADMIN_NOTIFICATIONS;
  });
  const [notifTabFilter, setNotifTabFilter] = useState<"all" | "unread">("all");

  // Admin accounts & permissions
  const [adminAccounts, setAdminAccounts] = useState<AdminAccountRecord[]>(
    () => {
      if (typeof window !== "undefined") {
        try {
          const saved = localStorage.getItem(ADMIN_STORAGE_KEYS.ACCOUNTS);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch {
          // Ignore
        }
      }
      return INITIAL_ADMIN_ACCOUNTS;
    }
  );
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminRole, setNewAdminRole] =
    useState<AdminAccountRecord["role"]>("Operations Admin");

  // Repair Request action modals (Reject / Edit / Assign)
  const [rejectingRequest, setRejectingRequest] =
    useState<AdminRepairRequest | null>(null);
  const [rejectionReasonDraft, setRejectionReasonDraft] = useState("");
  const [rejectionError, setRejectionError] = useState<string | null>(null);
  const [editingRequest, setEditingRequest] =
    useState<AdminRepairRequest | null>(null);
  const [completionRejectReason, setCompletionRejectReason] = useState("");

  // Staff Profile & Edit & Task Assignment modals
  const [viewingStaff, setViewingStaff] =
    useState<MaintenanceStaffMember | null>(null);
  const [editingStaff, setEditingStaff] =
    useState<MaintenanceStaffMember | null>(null);
  const [assigningRequest, setAssigningRequest] =
    useState<AdminRepairRequest | null>(null);
  const [assignStaffDraft, setAssignStaffDraft] = useState("");
  const [assignTargetDateDraft, setAssignTargetDateDraft] =
    useState("2026-12-14");
  const [assignError, setAssignError] = useState<string | null>(null);
  const [newStaffUniversityId, setNewStaffUniversityId] = useState("");
  const [newStaffDepartment, setNewStaffDepartment] = useState(
    "Facilities & Engineering"
  );
  const [newStaffPhone, setNewStaffPhone] = useState("");
  const [maxWorkloadThreshold, setMaxWorkloadThreshold] = useState("3");
  const [notifOverdueEnabled, setNotifOverdueEnabled] = useState(true);
  const [notifEmailEnabled, setNotifEmailEnabled] = useState(true);

  // Task Assignments UI filter/sort/drawer state
  const [taSearch, setTaSearch] = useState("");
  const [taStatusFilter, setTaStatusFilter] = useState("All");
  const [taSpecialtyFilter, setTaSpecialtyFilter] = useState("All specialties");
  const [taBuildingFilter, setTaBuildingFilter] = useState("All buildings");
  const [taSort, setTaSort] = useState<"busiest" | "overdue" | "alpha">(
    "busiest"
  );
  const [taAvailableExpanded, setTaAvailableExpanded] = useState(false);
  const [taMobileDrawerOpen, setTaMobileDrawerOpen] = useState(false);
  const [draggedRequestId, setDraggedRequestId] = useState<string | null>(null);

  // Activity Log filter state
  const [activityFilter, setActivityFilter] = useState("All activity");

  // System Preferences state (Screenshot 6)
  const [defaultRepairStatus, setDefaultRepairStatus] = useState("Pending");
  const [logRetention, setLogRetention] = useState("12 months");
  const [prefsCycle, setPrefsCycle] = useState(1);

  // Modals state
  const [viewingStudent, setViewingStudent] = useState<StudentUser | null>(
    null
  );
  const [editingStudent, setEditingStudent] = useState<StudentUser | null>(
    null
  );
  const [addingUserModal, setAddingUserModal] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserDept, setNewUserDept] = useState(
    "College of Computing & Information Sciences"
  );

  const [viewingLocation, setViewingLocation] =
    useState<CampusLocationCard | null>(null);
  const [editingLocation, setEditingLocation] =
    useState<CampusLocationCard | null>(null);
  const [editingLocationInitial, setEditingLocationInitial] =
    useState<CampusLocationCard | null>(null);
  const [addingLocationModal, setAddingLocationModal] = useState(false);
  const [newLocName, setNewLocName] = useState("");
  const [newLocSubtitle, setNewLocSubtitle] = useState("");
  const [newLocNotes, setNewLocNotes] = useState("");
  const [locationNotesPreview, setLocationNotesPreview] = useState(false);
  const [locationFormError, setLocationFormError] = useState<string | null>(
    null
  );
  const [locationFormSuccess, setLocationFormSuccess] = useState<string | null>(
    null
  );
  const [isSavingLocation, setIsSavingLocation] = useState(false);
  const [locationUnsavedWarning, setLocationUnsavedWarning] = useState(false);

  const [viewingLog, setViewingLog] = useState<ActivityLogEntry | null>(null);
  const [viewingRequest, setViewingRequest] =
    useState<AdminRepairRequest | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name: string;
  } | null>(null);

  const [adminProfileModal, setAdminProfileModal] = useState<
    "view" | "edit" | "password" | null
  >(null);
  const [adminDraftName, setAdminDraftName] = useState(adminProfile.name);
  const [adminDraftEmail, setAdminDraftEmail] = useState(adminProfile.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmAdminPassword, setConfirmAdminPassword] = useState("");
  const [showAdminPasswords, setShowAdminPasswords] = useState(false);
  const [adminPasswordCycle, setAdminPasswordCycle] = useState(1);
  const [isUpdatingAdminPassword, setIsUpdatingAdminPassword] = useState(false);
  const [adminPasswordError, setAdminPasswordError] = useState<string | null>(
    null
  );
  const [adminPasswordSuccess, setAdminPasswordSuccess] = useState<
    string | null
  >(null);

  const [addingStaffModal, setAddingStaffModal] = useState(false);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffSpecialty, setNewStaffSpecialty] = useState("HVAC & Climate");
  const [staffSpecialtyFilter, setStaffSpecialtyFilter] =
    useState("All specialties");

  // Toast notification
  const [toast, setToast] = useState<{
    title: string;
    subtitle?: string;
  } | null>(null);

  // Idempotency Ledger
  const processedKeysRef = useRef<Set<string>>(new Set());
  const actionCycleRef = useRef(1);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(ADMIN_STORAGE_KEYS.LEDGER);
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

  // Persist collections to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        ADMIN_STORAGE_KEYS.STUDENTS,
        JSON.stringify(students)
      );
    } catch {
      // Ignore
    }
  }, [students]);

  useEffect(() => {
    try {
      localStorage.setItem(
        ADMIN_STORAGE_KEYS.LOCATIONS,
        JSON.stringify(locations)
      );
    } catch {
      // Ignore
    }
  }, [locations]);

  useEffect(() => {
    try {
      localStorage.setItem(ADMIN_STORAGE_KEYS.STAFF, JSON.stringify(staffList));
    } catch {
      // Ignore
    }
  }, [staffList]);

  useEffect(() => {
    try {
      localStorage.setItem(
        ADMIN_STORAGE_KEYS.LOGS,
        JSON.stringify(activityLogs)
      );
    } catch {
      // Ignore
    }
  }, [activityLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(
        ADMIN_STORAGE_KEYS.REQUESTS,
        JSON.stringify(repairRequests)
      );
    } catch {
      // Ignore
    }
  }, [repairRequests]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Outside click / Escape handlers for dropdowns & modals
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
        setViewingStudent(null);
        setEditingStudent(null);
        setAddingUserModal(false);
        setViewingLocation(null);
        setViewingLog(null);
        setViewingRequest(null);
        setAdminProfileModal(null);
        setAddingStaffModal(false);
        setRejectingRequest(null);
        setEditingRequest(null);
        setAssigningRequest(null);
        setViewingStaff(null);
        setEditingStaff(null);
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
    const key = createIdempotencyKey(
      scope,
      signature,
      actionCycleRef.current
    );
    if (processedKeysRef.current.has(key)) {
      showToast(
        "Idempotent Action Deduplicated",
        `Key ${key} already executed.`
      );
      return { allowed: false, key };
    }
    processedKeysRef.current.add(key);
    actionCycleRef.current += 1;
    try {
      localStorage.setItem(
        ADMIN_STORAGE_KEYS.LEDGER,
        JSON.stringify(Array.from(processedKeysRef.current))
      );
    } catch {
      // Ignore
    }
    return { allowed: true, key };
  };

  const appendActivityLog = (
    title: string,
    category: ActivityLogEntry["category"],
    detailsMarkdown: string,
    idempotencyKey: string,
    relatedRequestId?: string
  ) => {
    const newEntry: ActivityLogEntry = {
      id: `LOG-${idempotencyKey}`,
      title,
      category,
      actor: `Admin ${adminProfile.name}`,
      userId: "JDJS-ADM-0001",
      userName: adminProfile.name,
      relatedRequestId,
      dateTime: "Just now",
      detailsMarkdown,
      idempotencyKey,
    };
    setActivityLogs((prev) => [newEntry, ...prev]);
  };

  const pushAdminNotification = (
    requestId: string,
    title: string,
    message: string,
    type: AdminNotification["type"],
    idempotencyKey: string
  ) => {
    const entry: AdminNotification = {
      id: `ANOTIF-${idempotencyKey}`,
      requestId,
      title,
      message,
      type,
      timestamp: "Just now",
      read: false,
    };
    setAdminNotifications((prev) => {
      const next = [entry, ...prev];
      try {
        localStorage.setItem(
          ADMIN_STORAGE_KEYS.NOTIFICATIONS,
          JSON.stringify(next)
        );
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const syncCrossPortalRequest = (
    req: AdminRepairRequest,
    notifMessage?: string
  ) => {
    try {
      // Sync to Student / User reports in localStorage
      const userRaw = localStorage.getItem("jdjs_srs_reports_v1");
      if (userRaw) {
        const parsed = JSON.parse(userRaw);
        if (Array.isArray(parsed)) {
          const updated = parsed.map((item: { id: string }) =>
            item.id === req.id
              ? {
                  ...item,
                  status: req.status,
                  rejectionReason: req.rejectionReason,
                }
              : item
          );
          localStorage.setItem("jdjs_srs_reports_v1", JSON.stringify(updated));
        }
      }
      if (notifMessage) {
        const userNotifsRaw = localStorage.getItem("jdjs_srs_notifications_v1");
        const userNotifs = userNotifsRaw ? JSON.parse(userNotifsRaw) : [];
        if (Array.isArray(userNotifs)) {
          userNotifs.unshift({
            id: `NOTIF-${req.id}-${req.status}`,
            reportId: req.id,
            title: req.title,
            message: notifMessage,
            date: TODAY_ISO,
            read: false,
          });
          localStorage.setItem(
            "jdjs_srs_notifications_v1",
            JSON.stringify(userNotifs)
          );
        }
      }

      // Sync to Crew requests if assigned
      const crewRaw = localStorage.getItem("jdjs_crew_requests_v3");
      if (crewRaw) {
        const parsed = JSON.parse(crewRaw);
        if (Array.isArray(parsed)) {
          const exists = parsed.some((c: { id: string }) => c.id === req.id);
          const mappedStatus =
            req.status === "Completed"
              ? "Completed"
              : req.status === "In Progress"
              ? "In Progress"
              : "Assigned";
          const nextCrew = exists
            ? parsed.map((c: { id: string }) =>
                c.id === req.id ? { ...c, status: mappedStatus } : c
              )
            : req.assignedStaff && req.assignedStaff !== "Unassigned"
            ? [
                {
                  id: req.id,
                  title: req.title,
                  location: req.location,
                  submittedBy: req.reporter,
                  dateSubmitted: req.submittedAt,
                  status: mappedStatus,
                  assignedDate: "Today",
                  priority: req.priority,
                  category: req.category || "General Maintenance",
                  attachment: req.attachment,
                  attachmentUrl: req.attachmentUrl,
                  descriptionMarkdown: req.descriptionMarkdown,
                  technicianNotesMarkdown: "- [ ] Inspect reported issue",
                },
                ...parsed,
              ]
            : parsed;
          localStorage.setItem("jdjs_crew_requests_v3", JSON.stringify(nextCrew));
        }
      }
    } catch {
      // Ignore cross-portal sync errors
    }
  };

  const isOverdueRequest = (req: AdminRepairRequest) =>
    Boolean(
      req.targetCompletionDate &&
        req.targetCompletionDate < TODAY_ISO &&
        req.status !== "Completed" &&
        req.status !== "Rejected" &&
        !req.archived
    );

  const navigateTo = (section: AdminNavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
    setNotifPopoverOpen(false);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Toggle student Active / Disabled status idempotently
  const handleToggleStudentStatus = (student: StudentUser) => {
    const nextStatus = student.status === "Active" ? "Disabled" : "Active";
    const { allowed, key } = registerIdempotentAction(
      "user-status",
      `${student.id}|${nextStatus}`
    );
    if (!allowed) return;

    setStudents((prev) =>
      prev.map((s) => (s.id === student.id ? { ...s, status: nextStatus } : s))
    );

    const actionWord = nextStatus === "Active" ? "enabled" : "disabled";
    appendActivityLog(
      `User account ${actionWord}: ${student.name}`,
      "Account",
      `Administrator **${adminProfile.name}** ${actionWord} student account for **${student.name}** (\`${student.email}\`).`,
      key
    );
    showToast(
      `${student.name} Account ${nextStatus}`,
      `Idempotency-Key: ${key}`
    );
  };

  // Add new student user idempotently
  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newUserName.trim();
    const trimmedEmail = newUserEmail.trim().toLowerCase();
    if (!trimmedName || !trimmedEmail) return;

    const { allowed, key } = registerIdempotentAction(
      "add-user",
      `${trimmedName}|${trimmedEmail}`
    );
    if (!allowed) return;

    const initials = trimmedName
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const newUser: StudentUser = {
      id: `USR-${key}`,
      initials: initials || "ST",
      name: trimmedName,
      email: trimmedEmail,
      status: "Active",
      registrationDate: "Today",
      reportsSubmitted: 0,
      lastActivity: "Just now",
      department: newUserDept,
      submittedRequests: [],
    };

    setStudents((prev) => [newUser, ...prev]);
    appendActivityLog(
      `New user registered: ${trimmedName}`,
      "Account",
      `Created student account for **${trimmedName}** (\`${trimmedEmail}\`) under **${newUserDept}**.`,
      key
    );
    setNewUserName("");
    setNewUserEmail("");
    setAddingUserModal(false);
    showToast(`Added ${trimmedName}`, `Idempotency-Key: ${key}`);
  };

  // Save edited student information
  const handleSaveEditedStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;

    const { allowed, key } = registerIdempotentAction(
      "edit-user",
      `${editingStudent.id}|${editingStudent.name}|${editingStudent.email}|${editingStudent.status}`
    );
    if (!allowed) return;

    const updatedInitials =
      editingStudent.name
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || editingStudent.initials;

    const updatedUser = { ...editingStudent, initials: updatedInitials };

    setStudents((prev) =>
      prev.map((s) => (s.id === updatedUser.id ? updatedUser : s))
    );
    appendActivityLog(
      `Updated user profile: ${updatedUser.name}`,
      "Account",
      `Updated account details for **${updatedUser.name}** (\`${updatedUser.email}\`).`,
      key
    );
    setEditingStudent(null);
    showToast(`Saved ${updatedUser.name}`, `Idempotency-Key: ${key}`);
  };

  // Toggle location Active / Disabled idempotently
  const handleToggleLocationStatus = (loc: CampusLocationCard) => {
    const nextStatus = loc.status === "Active" ? "Disabled" : "Active";
    const { allowed, key } = registerIdempotentAction(
      "loc-status",
      `${loc.id}|${nextStatus}`
    );
    if (!allowed) return;

    setLocations((prev) =>
      prev.map((l) => (l.id === loc.id ? { ...l, status: nextStatus } : l))
    );

    appendActivityLog(
      `Location ${nextStatus.toLowerCase()}: ${loc.name}`,
      "System",
      `Changed reporting coverage status for **${loc.name}** (${loc.subtitle}) to \`${nextStatus}\`.`,
      key
    );
    showToast(`${loc.name} is now ${nextStatus}`, `Idempotency-Key: ${key}`);
  };

  const openEditLocationModal = (loc: CampusLocationCard) => {
    setEditingLocation({ ...loc });
    setEditingLocationInitial({ ...loc });
    setLocationNotesPreview(false);
    setLocationFormError(null);
    setLocationFormSuccess(null);
    setLocationUnsavedWarning(false);
  };

  const openAddLocationModal = () => {
    setNewLocName("");
    setNewLocSubtitle("");
    setNewLocNotes("");
    setLocationNotesPreview(false);
    setLocationFormError(null);
    setLocationFormSuccess(null);
    setLocationUnsavedWarning(false);
    setAddingLocationModal(true);
  };

  const isEditLocationDirty = Boolean(
    editingLocation &&
      editingLocationInitial &&
      (editingLocation.name !== editingLocationInitial.name ||
        editingLocation.subtitle !== editingLocationInitial.subtitle ||
        editingLocation.notesMarkdown !== editingLocationInitial.notesMarkdown)
  );

  const isAddLocationDirty = Boolean(
    addingLocationModal &&
      (newLocName.trim() || newLocSubtitle.trim() || newLocNotes.trim())
  );

  const requestCloseEditLocation = () => {
    if (isSavingLocation) return;
    if (isEditLocationDirty && !locationUnsavedWarning) {
      setLocationUnsavedWarning(true);
      return;
    }
    setEditingLocation(null);
    setEditingLocationInitial(null);
    setLocationUnsavedWarning(false);
    setLocationFormError(null);
    setLocationFormSuccess(null);
  };

  const requestCloseAddLocation = () => {
    if (isSavingLocation) return;
    if (isAddLocationDirty && !locationUnsavedWarning) {
      setLocationUnsavedWarning(true);
      return;
    }
    setAddingLocationModal(false);
    setLocationUnsavedWarning(false);
    setLocationFormError(null);
    setLocationFormSuccess(null);
  };

  // Add new campus location idempotently with validation & duplicate detection
  const handleAddLocation = (e: React.FormEvent) => {
    e.preventDefault();
    setLocationFormError(null);
    setLocationFormSuccess(null);
    const trimmedName = newLocName.trim();
    const trimmedSub = newLocSubtitle.trim();
    const trimmedNotes = newLocNotes.trim();

    if (!trimmedName || !trimmedSub) {
      setLocationFormError(
        "Building name and coverage subtitle are required fields."
      );
      return;
    }
    if (trimmedName.length > 80 || trimmedSub.length > 120 || trimmedNotes.length > 1000) {
      setLocationFormError(
        "One or more fields exceed the allowed character limit."
      );
      return;
    }
    const duplicate = locations.some(
      (l) => l.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      setLocationFormError(
        `A building named "${trimmedName}" already exists. Please use a unique name.`
      );
      return;
    }

    const { allowed, key } = registerIdempotentAction(
      "add-location",
      `${trimmedName}|${trimmedSub}`
    );
    if (!allowed) return;

    setIsSavingLocation(true);
    setTimeout(() => {
      const created: CampusLocationCard = {
        id: `LOC-${key}`,
        name: trimmedName,
        subtitle: trimmedSub,
        status: "Active",
        associatedReports: 0,
        floors: "All Floors",
        notesMarkdown:
          trimmedNotes ||
          `Active repair reporting coverage for **${trimmedName}** (${trimmedSub}).`,
      };

      setLocations((prev) => [created, ...prev]);
      appendActivityLog(
        `New location added: ${trimmedName}`,
        "System",
        `Added campus location **${trimmedName}** (${trimmedSub}) to active coverage.`,
        key
      );
      setIsSavingLocation(false);
      setLocationUnsavedWarning(false);
      setLocationFormSuccess(`Building "${trimmedName}" saved successfully.`);
      showToast(`Added Location: ${trimmedName}`, `Idempotency-Key: ${key}`);
      setTimeout(() => {
        setNewLocName("");
        setNewLocSubtitle("");
        setNewLocNotes("");
        setAddingLocationModal(false);
        setLocationFormSuccess(null);
      }, 650);
    }, 280);
  };

  // Save edited location with validation & duplicate detection
  const handleSaveEditedLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLocation) return;
    setLocationFormError(null);
    setLocationFormSuccess(null);

    const trimmedName = editingLocation.name.trim();
    const trimmedSub = editingLocation.subtitle.trim();
    const trimmedNotes = editingLocation.notesMarkdown.trim();

    if (!trimmedName || !trimmedSub) {
      setLocationFormError(
        "Building name and coverage subtitle are required fields."
      );
      return;
    }
    if (trimmedName.length > 80 || trimmedSub.length > 120 || trimmedNotes.length > 1000) {
      setLocationFormError(
        "One or more fields exceed the allowed character limit."
      );
      return;
    }
    const duplicate = locations.some(
      (l) =>
        l.id !== editingLocation.id &&
        l.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      setLocationFormError(
        `Another building named "${trimmedName}" already exists.`
      );
      return;
    }

    const { allowed, key } = registerIdempotentAction(
      "edit-location",
      `${editingLocation.id}|${trimmedName}|${trimmedSub}|${trimmedNotes}`
    );
    if (!allowed) return;

    setIsSavingLocation(true);
    const updatedLoc: CampusLocationCard = {
      ...editingLocation,
      name: trimmedName,
      subtitle: trimmedSub,
      notesMarkdown: editingLocation.notesMarkdown,
    };

    setTimeout(() => {
      setLocations((prev) =>
        prev.map((l) => (l.id === updatedLoc.id ? updatedLoc : l))
      );
      appendActivityLog(
        `Location updated: ${updatedLoc.name}`,
        "System",
        `Updated details and markdown coverage notes for **${updatedLoc.name}**.`,
        key
      );
      setIsSavingLocation(false);
      setLocationUnsavedWarning(false);
      setEditingLocationInitial(updatedLoc);
      setLocationFormSuccess(`Changes to "${updatedLoc.name}" saved.`);
      showToast(`Updated ${updatedLoc.name}`, `Idempotency-Key: ${key}`);
      setTimeout(() => {
        setEditingLocation(null);
        setEditingLocationInitial(null);
        setLocationFormSuccess(null);
      }, 650);
    }, 280);
  };

  // Update Repair Request status or staff assignment idempotently
  const handleUpdateRepairRequest = (
    reqId: string,
    updates: Partial<AdminRepairRequest>
  ) => {
    const { allowed, key } = registerIdempotentAction(
      "update-request",
      `${reqId}|${JSON.stringify(updates)}`
    );
    if (!allowed) return;

    const nextUpdates: Partial<AdminRepairRequest> = {
      ...updates,
      ...(updates.status === "Completed" ? { completedAtIso: TODAY_ISO } : {}),
    };

    let updatedReq: AdminRepairRequest | null = null;
    setRepairRequests((prev) =>
      prev.map((r) => {
        if (r.id === reqId) {
          updatedReq = { ...r, ...nextUpdates };
          return updatedReq;
        }
        return r;
      })
    );
    setViewingRequest((prev) =>
      prev && prev.id === reqId ? { ...prev, ...nextUpdates } : prev
    );

    if (updatedReq) {
      syncCrossPortalRequest(
        updatedReq,
        updates.status
          ? `Your repair request ${reqId} is now "${updates.status}".`
          : updates.assignedStaff
          ? `Technician ${updates.assignedStaff} was assigned to ${reqId}.`
          : undefined
      );
    }

    if (updates.status) {
      appendActivityLog(
        updates.status === "Completed"
          ? `Report ${reqId} marked as Completed`
          : `Status changed to ${updates.status}`,
        updates.status === "Completed" ? "Completed" : "Status update",
        `Updated repair request \`${reqId}\` status to \`${updates.status}\`.`,
        key,
        reqId
      );
      pushAdminNotification(
        reqId,
        updates.status === "Completed"
          ? `Repair ${reqId} Completed`
          : `Repair ${reqId} Status Updated`,
        `${adminProfile.name} changed ${reqId} status to "${updates.status}".`,
        updates.status === "Completed" ? "completed" : "status",
        key
      );
    } else if (updates.assignedStaff) {
      appendActivityLog(
        `Report ${reqId} assigned to ${updates.assignedStaff}`,
        "Assignment",
        `Assigned technician **${updates.assignedStaff}** to repair request \`${reqId}\`.`,
        key,
        reqId
      );
      pushAdminNotification(
        reqId,
        `Technician Assigned to ${reqId}`,
        `Assigned ${updates.assignedStaff} to handle ${reqId}.`,
        "assigned",
        key
      );
    }

    showToast(`Updated Request ${reqId}`, `Idempotency-Key: ${key}`);
  };

  const handleReviewCompletionReport = (
    req: AdminRepairRequest,
    decision: "Approved" | "Rejected"
  ) => {
    if (!req.completionReport) return;
    if (decision === "Rejected" && !completionRejectReason.trim()) {
      showToast("Rejection Reason Required", "Explain what further work is needed.");
      return;
    }

    const { allowed, key } = registerIdempotentAction(
      "review-completion",
      `${req.id}|${decision}|${completionRejectReason.trim()}`
    );
    if (!allowed) return;

    const nextReport = {
      ...req.completionReport,
      reviewStatus: decision,
      rejectionReason:
        decision === "Rejected" ? completionRejectReason.trim() : undefined,
      reviewedBy: adminProfile.name,
      reviewedAt: TODAY_ISO,
    };

    const nextStatus: AdminRepairRequest["status"] =
      decision === "Approved" ? "Completed" : "In Progress";

    const updated: AdminRepairRequest = {
      ...req,
      status: nextStatus,
      completedAtIso: decision === "Approved" ? TODAY_ISO : req.completedAtIso,
      completionReport: nextReport,
    };

    setRepairRequests((prev) =>
      prev.map((r) => (r.id === req.id ? updated : r))
    );
    setViewingRequest(updated);

    try {
      const crewRaw = localStorage.getItem("jdjs_crew_requests_v3");
      if (crewRaw) {
        const parsed = JSON.parse(crewRaw);
        if (Array.isArray(parsed)) {
          const nextCrew = parsed.map((c: { id: string }) =>
            c.id === req.id
              ? { ...c, status: nextStatus, completionReport: nextReport }
              : c
          );
          localStorage.setItem("jdjs_crew_requests_v3", JSON.stringify(nextCrew));
        }
      }
      const crewNotifRaw = localStorage.getItem("jdjs_crew_notifications_v2");
      const crewNotifs = crewNotifRaw ? JSON.parse(crewNotifRaw) : [];
      if (Array.isArray(crewNotifs)) {
        crewNotifs.unshift({
          id: `CNOTIF-${key}`,
          requestId: req.id,
          title:
            decision === "Approved"
              ? `Completion Report Approved: ${req.id}`
              : `Completion Report Returned: ${req.id}`,
          message:
            decision === "Approved"
              ? `Admin ${adminProfile.name} verified ${req.id} as Completed.`
              : `Returned to In Progress: ${completionRejectReason.trim()}`,
          type:
            decision === "Approved"
              ? "Completion Approved"
              : "Completion Rejected",
          time: "Just now",
          read: false,
        });
        localStorage.setItem(
          "jdjs_crew_notifications_v2",
          JSON.stringify(crewNotifs)
        );
      }
    } catch {
      // Ignore cross-portal sync errors
    }

    syncCrossPortalRequest(
      updated,
      decision === "Approved"
        ? `Your repair request ${req.id} has been verified and marked Completed.`
        : `Repair ${req.id} requires further work before completion.`
    );
    appendActivityLog(
      decision === "Approved"
        ? `Verified completion report for ${req.id}`
        : `Rejected completion report for ${req.id}`,
      decision === "Approved" ? "Completed" : "Status update",
      decision === "Approved"
        ? `Administrator **${adminProfile.name}** verified completion of \`${req.id}\`.`
        : `Returned \`${req.id}\` to In Progress: ${completionRejectReason.trim()}`,
      key,
      req.id
    );
    setCompletionRejectReason("");
    showToast(
      decision === "Approved"
        ? `Verified & Completed ${req.id}`
        : `Returned ${req.id} to In Progress`
    );
  };

  const handleApproveRequest = (req: AdminRepairRequest) => {
    const { allowed, key } = registerIdempotentAction(
      "approve-request",
      `${req.id}|Approved`
    );
    if (!allowed) return;

    const updated: AdminRepairRequest = { ...req, status: "Approved" };
    setRepairRequests((prev) =>
      prev.map((r) => (r.id === req.id ? updated : r))
    );
    setViewingRequest((prev) => (prev && prev.id === req.id ? updated : prev));
    syncCrossPortalRequest(
      updated,
      `Your repair request ${req.id} has been approved and queued for technician assignment.`
    );
    appendActivityLog(
      `Approved repair request ${req.id}`,
      "Status update",
      `Administrator **${adminProfile.name}** approved \`${req.id}\` (${req.title}).`,
      key,
      req.id
    );
    pushAdminNotification(
      req.id,
      `Request ${req.id} Approved`,
      `${req.title} was approved for maintenance dispatch.`,
      "approved",
      key
    );
    showToast(`Approved ${req.id}`, `Ready for maintenance assignment`);
  };

  const handleConfirmRejectRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingRequest) return;
    const reason = rejectionReasonDraft.trim();
    if (!reason) {
      setRejectionError("A rejection explanation is required.");
      return;
    }
    const { allowed, key } = registerIdempotentAction(
      "reject-request",
      `${rejectingRequest.id}|${reason}`
    );
    if (!allowed) return;

    const updated: AdminRepairRequest = {
      ...rejectingRequest,
      status: "Rejected",
      rejectionReason: reason,
    };
    setRepairRequests((prev) =>
      prev.map((r) => (r.id === rejectingRequest.id ? updated : r))
    );
    setViewingRequest((prev) =>
      prev && prev.id === rejectingRequest.id ? updated : prev
    );
    syncCrossPortalRequest(
      updated,
      `Your repair request ${rejectingRequest.id} was rejected: ${reason}`
    );
    appendActivityLog(
      `Rejected repair request ${rejectingRequest.id}`,
      "Status update",
      `Administrator **${adminProfile.name}** rejected \`${rejectingRequest.id}\`.\n\n- **Reason:** ${reason}`,
      key,
      rejectingRequest.id
    );
    pushAdminNotification(
      rejectingRequest.id,
      `Request ${rejectingRequest.id} Rejected`,
      `${rejectingRequest.title} was rejected: ${reason}`,
      "rejected",
      key
    );
    setRejectingRequest(null);
    setRejectionReasonDraft("");
    setRejectionError(null);
    showToast(`Rejected ${updated.id}`, "Reporter notified with explanation");
  };

  const handleConfirmTaskAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningRequest) return;
    setAssignError(null);
    if (!assignStaffDraft) {
      setAssignError("Please select a maintenance staff member.");
      return;
    }
    if (assigningRequest.assignedStaff === assignStaffDraft) {
      setAssignError(
        `${assignStaffDraft} is already assigned to ${assigningRequest.id}. Select another technician to reassign.`
      );
      return;
    }
    const staffMember = staffList.find((s) => s.name === assignStaffDraft);
    if (staffMember?.accountStatus === "Deactivated") {
      setAssignError(
        `${assignStaffDraft}'s account is deactivated and cannot receive assignments.`
      );
      return;
    }

    const { allowed, key } = registerIdempotentAction(
      "assign-task",
      `${assigningRequest.id}|${assignStaffDraft}|${assignTargetDateDraft}`
    );
    if (!allowed) return;

    const nextStatus: AdminRepairStatus =
      assigningRequest.status === "Pending" ||
      assigningRequest.status === "Approved"
        ? "Assigned"
        : assigningRequest.status;

    const updated: AdminRepairRequest = {
      ...assigningRequest,
      assignedStaff: assignStaffDraft,
      targetCompletionDate: assignTargetDateDraft || undefined,
      status: nextStatus,
    };

    setRepairRequests((prev) =>
      prev.map((r) => (r.id === assigningRequest.id ? updated : r))
    );
    setViewingRequest((prev) =>
      prev && prev.id === assigningRequest.id ? updated : prev
    );
    syncCrossPortalRequest(
      updated,
      `Technician ${assignStaffDraft} was assigned to ${assigningRequest.id} (Target: ${assignTargetDateDraft}).`
    );
    appendActivityLog(
      `Assigned ${assignStaffDraft} to ${assigningRequest.id}`,
      "Assignment",
      `Assigned **${assignStaffDraft}** to \`${assigningRequest.id}\` with target completion date \`${assignTargetDateDraft}\`.`,
      key,
      assigningRequest.id
    );
    pushAdminNotification(
      assigningRequest.id,
      `Task Assigned: ${assigningRequest.id}`,
      `${assignStaffDraft} assigned to ${assigningRequest.title} (Due ${assignTargetDateDraft}).`,
      "assigned",
      key
    );
    setAssigningRequest(null);
    showToast(
      `Assigned ${updated.id} to ${assignStaffDraft}`,
      `Target date: ${assignTargetDateDraft}`
    );
  };

  const handleSaveEditedRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRequest) return;
    const { allowed, key } = registerIdempotentAction(
      "edit-request",
      `${editingRequest.id}|${editingRequest.title}|${editingRequest.location}|${editingRequest.priority}`
    );
    if (!allowed) return;

    setRepairRequests((prev) =>
      prev.map((r) => (r.id === editingRequest.id ? editingRequest : r))
    );
    setViewingRequest((prev) =>
      prev && prev.id === editingRequest.id ? editingRequest : prev
    );
    syncCrossPortalRequest(editingRequest);
    appendActivityLog(
      `Edited repair request ${editingRequest.id}`,
      "System",
      `Updated details for \`${editingRequest.id}\` (**${editingRequest.title}**).`,
      key,
      editingRequest.id
    );
    setEditingRequest(null);
    showToast(`Updated ${editingRequest.id}`);
  };

  const handleToggleArchiveRequest = (req: AdminRepairRequest) => {
    const nextArchived = !req.archived;
    const { allowed, key } = registerIdempotentAction(
      "archive-request",
      `${req.id}|${nextArchived}`
    );
    if (!allowed) return;
    setRepairRequests((prev) =>
      prev.map((r) =>
        r.id === req.id ? { ...r, archived: nextArchived } : r
      )
    );
    setViewingRequest((prev) =>
      prev && prev.id === req.id ? { ...prev, archived: nextArchived } : prev
    );
    appendActivityLog(
      `${nextArchived ? "Archived" : "Restored"} repair request ${req.id}`,
      "System",
      `${nextArchived ? "Archived" : "Restored"} \`${req.id}\` (${req.title}).`,
      key,
      req.id
    );
    showToast(nextArchived ? `Archived ${req.id}` : `Restored ${req.id}`);
  };

  const handleToggleStaffAccountStatus = (member: MaintenanceStaffMember) => {
    const nextAccountStatus =
      member.accountStatus === "Deactivated" ? "Active" : "Deactivated";
    const { allowed, key } = registerIdempotentAction(
      "staff-account-status",
      `${member.id}|${nextAccountStatus}`
    );
    if (!allowed) return;

    setStaffList((prev) =>
      prev.map((s) =>
        s.id === member.id
          ? {
              ...s,
              accountStatus: nextAccountStatus,
              status:
                nextAccountStatus === "Deactivated" ? "Off Duty" : "Available",
            }
          : s
      )
    );
    setViewingStaff((prev) =>
      prev && prev.id === member.id
        ? { ...prev, accountStatus: nextAccountStatus }
        : prev
    );
    appendActivityLog(
      `${nextAccountStatus === "Deactivated" ? "Deactivated" : "Activated"} staff account: ${member.name}`,
      "Account",
      `Set staff account status for **${member.name}** (${member.universityId || member.id}) to \`${nextAccountStatus}\`.`,
      key
    );
    showToast(
      `${member.name} Account ${nextAccountStatus}`,
      `Idempotency-Key: ${key}`
    );
  };

  const handleSaveEditedStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    const { allowed, key } = registerIdempotentAction(
      "edit-staff",
      `${editingStaff.id}|${editingStaff.name}|${editingStaff.specialty}|${editingStaff.email}`
    );
    if (!allowed) return;

    setStaffList((prev) =>
      prev.map((s) => (s.id === editingStaff.id ? editingStaff : s))
    );
    appendActivityLog(
      `Updated staff profile: ${editingStaff.name}`,
      "Account",
      `Updated profile details for **${editingStaff.name}** (${editingStaff.universityId || editingStaff.id}).`,
      key
    );
    setEditingStaff(null);
    showToast(`Updated ${editingStaff.name}`);
  };

  const handleAddAdminAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newAdminName.trim();
    const trimmedEmail = newAdminEmail.trim().toLowerCase();
    if (!trimmedName || !trimmedEmail) return;

    const { allowed, key } = registerIdempotentAction(
      "add-admin-account",
      `${trimmedName}|${trimmedEmail}|${newAdminRole}`
    );
    if (!allowed) return;

    const newAcc: AdminAccountRecord = {
      id: `ADM-${key}`,
      universityId: `JDJS-ADM-${String(adminAccounts.length + 1).padStart(4, "0")}`,
      name: trimmedName,
      email: trimmedEmail,
      role: newAdminRole,
      status: "Active",
      permissions:
        newAdminRole === "Super Admin"
          ? [
              "Approve & Reject Requests",
              "Assign Maintenance Staff",
              "Manage Staff & Admin Accounts",
              "Configure System Settings",
              "View Analytics & Activity Logs",
            ]
          : newAdminRole === "Operations Admin"
          ? [
              "Approve & Reject Requests",
              "Assign Maintenance Staff",
              "Manage Buildings & Facilities",
              "View Analytics & Activity Logs",
            ]
          : ["Approve & Reject Requests", "View Analytics & Activity Logs"],
    };

    const next = [newAcc, ...adminAccounts];
    setAdminAccounts(next);
    try {
      localStorage.setItem(ADMIN_STORAGE_KEYS.ACCOUNTS, JSON.stringify(next));
    } catch {
      // Ignore
    }
    appendActivityLog(
      `Added administrator account: ${trimmedName}`,
      "Account",
      `Created \`${newAdminRole}\` account for **${trimmedName}** (${trimmedEmail}).`,
      key
    );
    setNewAdminName("");
    setNewAdminEmail("");
    showToast(`Added Admin ${trimmedName}`);
  };

  // Remove repair request
  const handleRemoveRepairRequest = (reqId: string) => {
    const { allowed, key } = registerIdempotentAction("remove-request", reqId);
    if (!allowed) return;

    setRepairRequests((prev) => prev.filter((r) => r.id !== reqId));
    setViewingRequest(null);
    appendActivityLog(
      `Archived repair request ${reqId}`,
      "System",
      `Removed repair request \`${reqId}\` from active queue.`,
      key
    );
    showToast(`Removed ${reqId}`, `Idempotency-Key: ${key}`);
  };

  // Save System Preferences (Screenshot 6)
  const handleSaveSystemPreferences = (e: React.FormEvent) => {
    e.preventDefault();
    const key = createIdempotencyKey(
      "system-prefs",
      `${defaultRepairStatus}|${logRetention}`,
      prefsCycle
    );
    if (processedKeysRef.current.has(key)) {
      showToast(
        "Preferences Already Saved",
        `Idempotent replay (${key}) — no changes required.`
      );
      return;
    }
    processedKeysRef.current.add(key);
    setPrefsCycle((c) => c + 1);
    appendActivityLog(
      `System preferences updated`,
      "System",
      `Default repair status set to \`${defaultRepairStatus}\`; activity log retention set to \`${logRetention}\`.`,
      key
    );
    showToast("System Preferences Saved", `Idempotency-Key: ${key}`);
  };

  // Change Administrator Password (used by both Settings card & Profile modal)
  const handleAdminPasswordSubmit = async (
    e: React.FormEvent,
    closeModalOnSuccess = false
  ) => {
    e.preventDefault();
    setAdminPasswordError(null);
    setAdminPasswordSuccess(null);

    if (!currentPassword) {
      setAdminPasswordError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setAdminPasswordError("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmAdminPassword) {
      setAdminPasswordError("New password and confirmation do not match.");
      return;
    }

    const key = createIdempotencyKey(
      "admin-change-password",
      `${adminProfile.email}|${newPassword.length}`,
      adminPasswordCycle
    );

    if (processedKeysRef.current.has(key)) {
      showToast(
        "Password Already Updated",
        `Idempotent replay (${key}) — no duplicate update sent.`
      );
      return;
    }

    setIsUpdatingAdminPassword(true);
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key,
        },
        body: JSON.stringify({
          action: "change-password",
          email: adminProfile.email,
          currentPassword,
          newPassword,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        setAdminPasswordError(data.error || "Unable to update password.");
        return;
      }

      processedKeysRef.current.add(key);
      try {
        localStorage.setItem(
          ADMIN_STORAGE_KEYS.LEDGER,
          JSON.stringify(Array.from(processedKeysRef.current))
        );
      } catch {
        // Ignore
      }
      setAdminPasswordCycle((c) => c + 1);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmAdminPassword("");
      setAdminPasswordSuccess("Administrator password has been updated.");
      appendActivityLog(
        "Administrator security credentials updated",
        "Account",
        `Updated password for **${adminProfile.name}** (${adminProfile.email}).`,
        key
      );
      showToast("Password Updated Successfully", `Idempotency-Key: ${key}`);
      if (closeModalOnSuccess) {
        setAdminProfileModal(null);
      }
    } catch {
      setAdminPasswordError("Network error while updating password.");
    } finally {
      setIsUpdatingAdminPassword(false);
    }
  };

  // Add Maintenance Staff Member
  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newStaffName.trim();
    const trimmedEmail = newStaffEmail.trim().toLowerCase();
    if (!trimmedName || !trimmedEmail) return;

    const { allowed, key } = registerIdempotentAction(
      "add-staff",
      `${trimmedName}|${trimmedEmail}`
    );
    if (!allowed) return;

    const initials = trimmedName
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const newMember: MaintenanceStaffMember = {
      id: `STF-${key}`,
      universityId:
        newStaffUniversityId.trim() ||
        `JDJS-STF-${String(staffList.length + 1001)}`,
      initials: initials || "MT",
      name: trimmedName,
      email: trimmedEmail,
      phone: newStaffPhone.trim() || "+63 (02) 8555-0188",
      department: newStaffDepartment.trim() || "Facilities & Engineering",
      specialty: newStaffSpecialty,
      status: "Available",
      accountStatus: "Active",
      activeAssignments: 0,
      completedRepairs: 0,
    };

    setStaffList((prev) => [newMember, ...prev]);
    appendActivityLog(
      `Added maintenance staff: ${trimmedName}`,
      "System",
      `Registered technician **${trimmedName}** (${newMember.universityId}, ${newStaffSpecialty}).`,
      key
    );
    setNewStaffName("");
    setNewStaffEmail("");
    setNewStaffUniversityId("");
    setNewStaffPhone("");
    setAddingStaffModal(false);
    showToast(`Added Technician ${trimmedName}`, `Idempotency-Key: ${key}`);
  };

  // Dashboard statistics (computed from live records)
  const dashboardStats = useMemo(() => {
    const nonArchived = repairRequests.filter((r) => !r.archived);
    return {
      total: nonArchived.length,
      pending: nonArchived.filter((r) => r.status === "Pending").length,
      approved: nonArchived.filter((r) => r.status === "Approved").length,
      inProgress: nonArchived.filter((r) => r.status === "In Progress").length,
      completed: nonArchived.filter((r) => r.status === "Completed").length,
      rejected: nonArchived.filter((r) => r.status === "Rejected").length,
      overdue: nonArchived.filter((r) => isOverdueRequest(r)).length,
    };
  }, [repairRequests]);

  // Active ongoing repair requests (excludes Completed, Rejected, Archived)
  const activeRepairRequests = useMemo(
    () =>
      repairRequests.filter(
        (req) =>
          !req.archived &&
          req.status !== "Completed" &&
          req.status !== "Rejected"
      ),
    [repairRequests]
  );

  // Filtered Repair Requests for Dashboard Active Ongoing Queue
  const filteredRepairRequests = useMemo(() => {
    return activeRepairRequests.filter((req) => {
      const matchStatus =
        dashStatusFilter === "All statuses" || req.status === dashStatusFilter;
      const matchLoc =
        dashLocationFilter === "All locations" ||
        req.location === dashLocationFilter;
      const matchStaff =
        dashStaffFilter === "All staff" ||
        req.assignedStaff === dashStaffFilter;
      return matchStatus && matchLoc && matchStaff;
    });
  }, [activeRepairRequests, dashStatusFilter, dashLocationFilter, dashStaffFilter]);

  // Filtered Repair Requests for Dedicated Repair Requests Management Page
  const filteredReportsPageRequests = useMemo(() => {
    const q = reportSearchQuery.trim().toLowerCase();
    const todayMs = new Date(`${TODAY_ISO}T00:00:00Z`).getTime();
    return repairRequests.filter((req) => {
      if (!showArchivedRequests && req.archived) return false;
      if (showArchivedRequests && !req.archived) return false;

      const matchQuery =
        !q ||
        req.id.toLowerCase().includes(q) ||
        req.title.toLowerCase().includes(q) ||
        req.reporter.toLowerCase().includes(q) ||
        req.location.toLowerCase().includes(q);

      const matchStatus =
        dashStatusFilter === "All statuses"
          ? true
          : dashStatusFilter === "Overdue"
          ? isOverdueRequest(req)
          : req.status === dashStatusFilter;

      const matchLoc =
        dashLocationFilter === "All locations" ||
        req.location === dashLocationFilter;

      const matchStaff =
        dashStaffFilter === "All staff" ||
        req.assignedStaff === dashStaffFilter;

      let matchDate = true;
      if (reportDateFilter !== "All dates" && req.submittedDateIso) {
        const subMs = new Date(`${req.submittedDateIso}T00:00:00Z`).getTime();
        const diffDays = (todayMs - subMs) / 86400000;
        if (reportDateFilter === "Today") matchDate = diffDays <= 0;
        else if (reportDateFilter === "Last 7 days") matchDate = diffDays <= 7;
        else if (reportDateFilter === "Last 30 days") matchDate = diffDays <= 30;
      }

      return matchQuery && matchStatus && matchLoc && matchStaff && matchDate;
    });
  }, [
    repairRequests,
    showArchivedRequests,
    reportSearchQuery,
    dashStatusFilter,
    dashLocationFilter,
    dashStaffFilter,
    reportDateFilter,
  ]);

  const unreadNotificationsCount = useMemo(
    () => adminNotifications.filter((n) => !n.read).length,
    [adminNotifications]
  );

  // Dynamic staff workload map from live repairRequests
  const staffWorkloadMap = useMemo(() => {
    const map = new Map<string, number>();
    repairRequests.forEach((req) => {
      if (
        !req.archived &&
        req.assignedStaff &&
        req.assignedStaff !== "Unassigned" &&
        req.status !== "Completed" &&
        req.status !== "Rejected"
      ) {
        map.set(req.assignedStaff, (map.get(req.assignedStaff) ?? 0) + 1);
      }
    });
    return map;
  }, [repairRequests]);

  // Filtered Activity Logs
  const filteredActivityLogs = useMemo(() => {
    if (activityFilter === "All activity") return activityLogs;
    return activityLogs.filter((log) => log.category === activityFilter);
  }, [activityLogs, activityFilter]);

  const locationFilterOptions = useMemo(
    () => ["All locations", ...locations.map((l) => l.name)],
    [locations]
  );

  const staffFilterOptions = useMemo(
    () => ["All staff", ...staffList.map((s) => s.name)],
    [staffList]
  );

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

      {/* ==================== LEFT SIDEBAR ==================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[252px] shrink-0 flex-col justify-between bg-[#162338] text-white transition-all duration-200 ease-in-out lg:static lg:translate-x-0 ${
          sidebarCollapsed ? "lg:w-[76px]" : "lg:w-[252px]"
        } ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          {/* Top Brand Header */}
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
                Repair Management System
              </p>
            </div>
          </div>

          {/* Sidebar Nav Items */}
          <nav
            aria-label="Administrator Navigation"
            className={`flex-1 overflow-y-auto px-3 space-y-1 py-3 max-h-[calc(100vh-190px)] ${
              sidebarCollapsed ? "lg:pt-4 lg:px-2.5" : ""
            }`}
          >
            {/* MAIN MENU */}
            <div className={`px-3 pt-1 pb-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <p className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#8ea4c2]">
                MAIN MENU
              </p>
            </div>

            {(
              [
                { id: "dashboard", label: "Dashboard" },
                { id: "reports", label: "Repair Requests" },
                { id: "maintenance-staff", label: "Maintenance Staff" },
                { id: "task-assignments", label: "Task Assignments" },
                { id: "locations", label: "Buildings and Facilities" },
              ] as const
            ).map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  title={item.label}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all cursor-pointer ${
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
                  <span className={`truncate ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}

            {/* MONITORING */}
            <div className={`px-3 pt-3 pb-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <p className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#8ea4c2]">
                MONITORING
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigateTo("analytics")}
              title="Reports and Analytics"
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
              } ${
                activeSection === "analytics"
                  ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                  : "border border-transparent text-[#c8d8e6] hover:bg-white/8 hover:text-white font-medium"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  activeSection === "analytics" ? "bg-[#162338]" : "bg-[#d4a843]"
                }`}
              />
              <span className={`truncate ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                Reports and Analytics
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo("activity-logs")}
              title="Activity Logs"
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
              } ${
                activeSection === "activity-logs"
                  ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                  : "border border-transparent text-[#c8d8e6] hover:bg-white/8 hover:text-white font-medium"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  activeSection === "activity-logs" ? "bg-[#162338]" : "bg-[#d4a843]"
                }`}
              />
              <span className={`truncate ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                Activity Logs
              </span>
            </button>

            {/* SYSTEM */}
            <div className={`px-3 pt-3 pb-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <p className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#8ea4c2]">
                SYSTEM
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigateTo("profile")}
              title="My Profile"
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
              } ${
                activeSection === "profile"
                  ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                  : "border border-transparent text-[#c8d8e6] hover:bg-white/8 hover:text-white font-medium"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  activeSection === "profile" ? "bg-[#162338]" : "bg-[#d4a843]"
                }`}
              />
              <span className={`truncate ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                My Profile
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo("settings")}
              title="System Settings"
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
              } ${
                activeSection === "settings"
                  ? "bg-[#d4a843] border border-[#d4a843] text-[#162338] font-semibold shadow-xs"
                  : "border border-transparent text-[#c8d8e6] hover:bg-white/8 hover:text-white font-medium"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  activeSection === "settings" ? "bg-[#162338]" : "bg-[#d4a843]"
                }`}
              />
              <span className={`truncate ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                System Settings
              </span>
            </button>
          </nav>
        </div>

        {/* Bottom Log Out Footer */}
        <div
          className={`border-t border-white/10 px-4 py-4 ${
            sidebarCollapsed ? "lg:px-2.5" : ""
          }`}
        >

          <button
            type="button"
            onClick={onSignOut}
            title="Log Out"
            className={`w-full flex items-center gap-3 px-2 py-2 rounded-lg text-[13.5px] font-medium text-[#c8d8e6] hover:bg-white/8 hover:text-white transition-colors cursor-pointer ${
              sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
            }`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#d4a843"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4 shrink-0"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" x2="9" y1="12" y2="12" />
            </svg>
            <span className={sidebarCollapsed ? "lg:hidden" : ""}>Log Out</span>
          </button>
        </div>
      </aside>

      {/* ==================== RIGHT MAIN COLUMN ==================== */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top White Sticky Header */}
        <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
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
              <p className="text-[16px] sm:text-[18px] font-bold tracking-tight text-[#162338] leading-tight">
                Administrator Portal
              </p>
            </div>
          </div>

          {/* Right Header Controls: Notification Bell + Admin Profile Dropdown */}
          <div className="flex items-center gap-4">
            {/* Notification Bell with Badge */}
            <div ref={notifPopoverRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifPopoverOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-[#162338] transition-colors cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-5 h-5"
                >
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d97724] px-1 text-[10px] font-bold text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {notifPopoverOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200/90 bg-white shadow-[0_18px_45px_rgba(15,26,44,0.16)] overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/60">
                    <span className="text-xs font-bold text-[#162338]">
                      Notifications ({unreadNotificationsCount} unread)
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAdminNotifications((prev) =>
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
                    {adminNotifications.slice(0, 5).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setAdminNotifications((prev) =>
                            prev.map((n) =>
                              n.id === item.id ? { ...n, read: true } : n
                            )
                          );
                          const matchedReq = repairRequests.find(
                            (r) => r.id === item.requestId
                          );
                          if (matchedReq) {
                            setViewingRequest(matchedReq);
                          } else {
                            navigateTo("notifications");
                          }
                          setNotifPopoverOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                          item.read ? "opacity-75" : "bg-[#f8fafc]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[#162338] truncate">
                            {item.title}
                          </p>
                          {!item.read && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-[#d4a843]" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                          {item.message}
                        </p>
                        <p className="text-[10.5px] text-slate-400 mt-0.5">
                          {item.requestId} · {item.timestamp}
                        </p>
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-slate-100 p-2 bg-slate-50/40 text-center">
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

            <div className="h-6 w-px bg-slate-200" aria-hidden="true" />

            {/* Maria Lopez Profile Trigger & Dropdown (Screenshot 1) */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotifPopoverOpen(false);
                }}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eaf0f6] text-xs font-bold text-[#162338]">
                  {adminProfile.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={adminProfile.avatarUrl}
                      alt={adminProfile.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    adminProfile.initials
                  )}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-[13.5px] font-semibold text-slate-800 leading-tight">
                    {adminProfile.name}
                  </p>
                  <p className="text-[11.5px] text-slate-400 leading-tight mt-0.5">
                    {adminProfile.role}
                  </p>
                </div>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                    profileMenuOpen ? "rotate-180 text-[#162338]" : ""
                  }`}
                >
                  <path
                    fillRule="evenodd"
                    d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>

              {/* Profile Dropdown Menu (Matches Screenshot 1 verbatim) */}
              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200/90 bg-white py-3 px-2 shadow-[0_18px_45px_rgba(15,26,44,0.16)] z-50"
                >
                  {/* PROFILE Section */}
                  <div className="px-2 pb-2">
                    <p className="px-2 pb-1.5 text-[10px] font-bold tracking-[0.14em] uppercase text-slate-400">
                      PROFILE
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAdminProfileModal("view");
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-700 hover:bg-[#f1f5f9] hover:text-[#162338] transition-colors cursor-pointer"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        className="w-4 h-4 text-slate-500"
                      >
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                      <span>View Profile</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAdminDraftName(adminProfile.name);
                        setAdminDraftEmail(adminProfile.email);
                        setAdminProfileModal("edit");
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-700 hover:bg-[#f1f5f9] hover:text-[#162338] transition-colors cursor-pointer"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        className="w-4 h-4 text-slate-500"
                      >
                        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                      </svg>
                      <span>Edit Profile</span>
                    </button>
                  </div>

                  {/* ACCOUNT Section */}
                  <div className="border-t border-slate-100 px-2 py-2">
                    <p className="px-2 pb-1.5 text-[10px] font-bold tracking-[0.14em] uppercase text-slate-400">
                      ACCOUNT
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateTo("settings")}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-700 hover:bg-[#f1f5f9] hover:text-[#162338] transition-colors cursor-pointer"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        className="w-4 h-4 text-slate-500"
                      >
                        <circle cx="12" cy="12" r="3" />
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                      </svg>
                      <span>Account Settings</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAdminProfileModal("password");
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-700 hover:bg-[#f1f5f9] hover:text-[#162338] transition-colors cursor-pointer"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        className="w-4 h-4 text-slate-500"
                      >
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <path d="m9 12 2 2 4-4" />
                      </svg>
                      <span>Change Password</span>
                    </button>
                  </div>

                  {/* SYSTEM Section */}
                  <div className="border-t border-slate-100 px-2 py-2">
                    <p className="px-2 pb-1.5 text-[10px] font-bold tracking-[0.14em] uppercase text-slate-400">
                      SYSTEM
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateTo("activity-logs")}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-700 hover:bg-[#f1f5f9] hover:text-[#162338] transition-colors cursor-pointer"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        className="w-4 h-4 text-slate-500"
                      >
                        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                      </svg>
                      <span>Activity Logs</span>
                    </button>
                  </div>

                  {/* SESSION Section */}
                  <div className="border-t border-slate-100 px-2 pt-2">
                    <p className="px-2 pb-1.5 text-[10px] font-bold tracking-[0.14em] uppercase text-slate-400">
                      SESSION
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={onSignOut}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#c94a4a] hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        className="w-4 h-4"
                      >
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" x2="9" y1="12" y2="12" />
                      </svg>
                      <span>Log Out</span>
                    </button>
                  </div>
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
            className="relative z-10 flex-1 overflow-y-auto scroll-smooth p-6 sm:p-8"
          >
          {/* ==================== 1. ADMINISTRATOR DASHBOARD ==================== */}
          {activeSection === "dashboard" && (
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Administrator Dashboard
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Central operations overview for JDJS University repair
                    requests, staff assignments, and facility status.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo("reports")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
                >
                  Open Repair Requests →
                </button>
              </div>

              {/* 7 Clickable Dashboard Statistics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {[
                  {
                    label: "Total Requests",
                    value: dashboardStats.total,
                    filter: "All statuses",
                    accent: "border-t-[#162338]",
                    text: "text-[#162338]",
                  },
                  {
                    label: "Pending",
                    value: dashboardStats.pending,
                    filter: "Pending",
                    accent: "border-t-[#d4a843]",
                    text: "text-amber-700",
                  },
                  {
                    label: "Approved",
                    value: dashboardStats.approved,
                    filter: "Approved",
                    accent: "border-t-sky-600",
                    text: "text-sky-700",
                  },
                  {
                    label: "In Progress",
                    value: dashboardStats.inProgress,
                    filter: "In Progress",
                    accent: "border-t-blue-600",
                    text: "text-blue-700",
                  },
                  {
                    label: "Completed",
                    value: dashboardStats.completed,
                    filter: "Completed",
                    accent: "border-t-emerald-600",
                    text: "text-emerald-700",
                  },
                  {
                    label: "Rejected",
                    value: dashboardStats.rejected,
                    filter: "Rejected",
                    accent: "border-t-rose-600",
                    text: "text-rose-700",
                  },
                  {
                    label: "Overdue",
                    value: dashboardStats.overdue,
                    filter: "Overdue",
                    accent: "border-t-red-700",
                    text: "text-red-700",
                  },
                ].map((stat) => (
                  <button
                    key={stat.label}
                    type="button"
                    onClick={() => {
                      setDashStatusFilter(stat.filter);
                      setShowArchivedRequests(false);
                      navigateTo("reports");
                    }}
                    className={`rounded-2xl border border-slate-200/80 border-t-4 ${stat.accent} bg-white p-4 text-left shadow-2xs hover:shadow-md hover:border-[#d4a843] transition-all cursor-pointer`}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {stat.label}
                    </p>
                    <p className={`mt-2 text-2xl font-bold ${stat.text}`}>
                      {stat.value}
                    </p>
                    <p className="mt-1 text-[10.5px] font-medium text-slate-400">
                      Click to view →
                    </p>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                {/* Card Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 pt-6 pb-5 border-b border-slate-100">
                  <div>
                    <h2 className="text-[15.5px] font-bold text-[#162338]">
                      Active Ongoing &amp; Recently Submitted Repairs
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Review, assign, update, or inspect active ongoing repair
                      requests.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() =>
                        setShowEmptyDashboardState((prev) => !prev)
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#162338] transition-colors cursor-pointer"
                    >
                      {showEmptyDashboardState
                        ? `Show Active Queue (${activeRepairRequests.length})`
                        : "Show Empty State View"}
                    </button>
                  </div>
                </div>

                {/* Filter Dropdowns Row */}
                <div className="flex flex-wrap items-center gap-3 px-6 py-4 border-b border-slate-100">
                  <div className="w-40">
                    <CustomDropdown
                      compact
                      value={dashStatusFilter}
                      onChange={setDashStatusFilter}
                      options={[
                        "All statuses",
                        "Pending",
                        "Approved",
                        "Assigned",
                        "In Progress",
                        "On Hold",
                      ]}
                    />
                  </div>
                  <div className="w-44">
                    <CustomDropdown
                      compact
                      value={dashLocationFilter}
                      onChange={setDashLocationFilter}
                      options={locationFilterOptions}
                    />
                  </div>
                  <div className="w-40">
                    <CustomDropdown
                      compact
                      value={dashStaffFilter}
                      onChange={setDashStaffFilter}
                      options={staffFilterOptions}
                    />
                  </div>
                </div>

                {/* Body: Empty State or Active Requests Table */}
                {showEmptyDashboardState ||
                filteredRepairRequests.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#eaf0f6] text-[#162338]">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-5 h-5"
                      >
                        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" x2="8" y1="13" y2="13" />
                        <line x1="16" x2="8" y1="17" y2="17" />
                      </svg>
                    </div>
                    <h3 className="mt-4 text-[15px] font-bold text-[#162338]">
                      No Active Repair Requests
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      There are currently no matching active repair requests to
                      display.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
                    <table className="w-full text-left border-collapse min-w-[760px]">
                      <thead className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <tr>
                          <th className="py-3.5 pl-6 pr-4">REQUEST</th>
                          <th className="py-3.5 px-4">LOCATION</th>
                          <th className="py-3.5 px-4">REPORTER</th>
                          <th className="py-3.5 px-4">ASSIGNED STAFF</th>
                          <th className="py-3.5 px-4">STATUS</th>
                          <th className="py-3.5 pl-4 pr-6 text-right">
                            ACTIONS
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredRepairRequests.map((req) => {
                          const previewUrl = getAttachmentPreviewUrl(
                            req.attachment,
                            req.attachmentUrl
                          );
                          const overdue = isOverdueRequest(req);
                          return (
                            <tr
                              key={req.id}
                              className="hover:bg-slate-50/80 transition-colors"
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
                                      title="Click to zoom uploaded photo"
                                      className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-2xs hover:ring-2 hover:ring-[#d4a843] transition-all cursor-zoom-in"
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
                                    <div className="flex items-center gap-2">
                                      <p className="font-bold text-[#162338] text-[13.5px]">
                                        {req.title}
                                      </p>
                                      {overdue && (
                                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                          Overdue
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                                      {req.id} · {req.submittedAt}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-4 px-4 text-xs font-medium text-slate-700">
                                {req.location}
                              </td>
                              <td className="py-4 px-4 text-xs text-slate-600">
                                {req.reporter}
                              </td>
                              <td className="py-4 px-4 text-xs font-medium text-[#162338]">
                                {req.assignedStaff}
                              </td>
                              <td className="py-4 px-4">
                                <RepairStatusPill status={req.status} />
                              </td>
                              <td className="py-4 pl-4 pr-6 text-right">
                                <button
                                  type="button"
                                  onClick={() => setViewingRequest(req)}
                                  className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[#162338] hover:bg-slate-100 cursor-pointer"
                                >
                                  Manage
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Lower Dashboard Panels: Staff Availability & Recent System Activities */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Maintenance Staff Availability */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div>
                      <h2 className="text-[15.5px] font-bold text-[#162338]">
                        Maintenance Staff Availability
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Live technician status and active task workload
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo("maintenance-staff")}
                      className="text-xs font-semibold text-[#162338] hover:underline cursor-pointer"
                    >
                      Manage staff →
                    </button>
                  </div>
                  <div className="mt-4 divide-y divide-slate-100">
                    {staffList.slice(0, 5).map((member) => {
                      const activeCount = staffWorkloadMap.get(member.name) ?? 0;
                      return (
                        <div
                          key={member.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eaf0f6] text-xs font-bold text-[#162338]">
                              {member.initials}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#162338] truncate">
                                {member.name}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {member.universityId} · {member.specialty}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-semibold text-slate-600">
                              {activeCount} active
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                                member.accountStatus === "Deactivated"
                                  ? "bg-slate-200 text-slate-600"
                                  : member.status === "Available"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : member.status === "On Assignment"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {member.accountStatus === "Deactivated"
                                ? "Deactivated"
                                : member.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recent System Activities */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div>
                      <h2 className="text-[15.5px] font-bold text-[#162338]">
                        Recent System Activities
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Automatically recorded administrative and crew events
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo("activity-logs")}
                      className="text-xs font-semibold text-[#162338] hover:underline cursor-pointer"
                    >
                      View all logs →
                    </button>
                  </div>
                  <div className="mt-4 divide-y divide-slate-100">
                    {activityLogs.slice(0, 5).map((log) => (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => setViewingLog(log)}
                        className="w-full py-3 flex items-start justify-between gap-3 text-left hover:bg-slate-50/70 rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#162338] truncate">
                            {log.title}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                            {log.userName || log.actor}
                            {log.relatedRequestId
                              ? ` · ${log.relatedRequestId}`
                              : ""}
                          </p>
                        </div>
                        <span className="text-[10.5px] text-slate-400 shrink-0">
                          {log.dateTime}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. REPAIR REQUESTS MANAGEMENT VIEW ==================== */}
          {activeSection === "reports" && (
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Repair Requests
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Search, filter, approve, reject, edit, assign personnel, and
                    monitor campus repair requests.
                  </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setShowArchivedRequests((prev) => !prev)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      showArchivedRequests
                        ? "border-[#162338] bg-[#162338] text-white"
                        : "border-slate-200 bg-white text-[#162338] hover:bg-slate-50"
                    }`}
                  >
                    {showArchivedRequests
                      ? "Showing Archived Requests"
                      : "View Archived Requests"}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                <div className="flex flex-wrap items-center gap-3 px-6 py-4 border-b border-slate-100">
                  <div className="flex-1 min-w-[210px]">
                    <input
                      type="text"
                      value={reportSearchQuery}
                      onChange={(e) => setReportSearchQuery(e.target.value)}
                      placeholder="Search by Request ID, student name, title, or location..."
                      className="w-full h-9 rounded-xl border border-slate-200 px-3.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
                    />
                  </div>
                  <div className="w-40">
                    <CustomDropdown
                      compact
                      value={dashStatusFilter}
                      onChange={setDashStatusFilter}
                      options={[
                        "All statuses",
                        ...ALL_REPAIR_STATUSES,
                        "Overdue",
                      ]}
                    />
                  </div>
                  <div className="w-44">
                    <CustomDropdown
                      compact
                      value={dashLocationFilter}
                      onChange={setDashLocationFilter}
                      options={locationFilterOptions}
                    />
                  </div>
                  <div className="w-36">
                    <CustomDropdown
                      compact
                      value={reportDateFilter}
                      onChange={setReportDateFilter}
                      options={[
                        "All dates",
                        "Today",
                        "Last 7 days",
                        "Last 30 days",
                      ]}
                    />
                  </div>
                  <div className="w-40">
                    <CustomDropdown
                      compact
                      value={dashStaffFilter}
                      onChange={setDashStaffFilter}
                      options={staffFilterOptions}
                    />
                  </div>
                </div>

                {filteredReportsPageRequests.length === 0 ? (
                  <div className="py-16 px-6 text-center text-xs text-slate-400">
                    No repair requests match the selected search or filter
                    criteria.
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                    <table className="w-full text-left border-collapse min-w-[920px]">
                      <thead className="sticky top-0 z-10 bg-slate-50/90 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <tr>
                          <th className="py-3.5 pl-6 pr-4">REPORT</th>
                          <th className="py-3.5 px-4">LOCATION</th>
                          <th className="py-3.5 px-4">SUBMITTED BY</th>
                          <th className="py-3.5 px-4">ASSIGNED STAFF</th>
                          <th className="py-3.5 px-4">STATUS</th>
                          <th className="py-3.5 pl-4 pr-6 text-right">
                            ACTIONS
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredReportsPageRequests.map((req) => {
                          const previewUrl = getAttachmentPreviewUrl(
                            req.attachment,
                            req.attachmentUrl
                          );
                          const overdue = isOverdueRequest(req);
                          return (
                            <tr
                              key={req.id}
                              className="hover:bg-slate-50/80 transition-colors"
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
                                      title="Click to zoom uploaded photo"
                                      className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-2xs hover:ring-2 hover:ring-[#d4a843] transition-all cursor-zoom-in"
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
                                    <div className="flex items-center gap-2">
                                      <p className="font-bold text-[#162338] text-[13.5px]">
                                        {req.title}
                                      </p>
                                      {overdue && (
                                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                          Overdue
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                                      {req.id} · {req.submittedAt}
                                      {req.targetCompletionDate
                                        ? ` · Due ${req.targetCompletionDate}`
                                        : ""}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-4 px-4 text-xs font-medium text-slate-700">
                                {req.location}
                              </td>
                              <td className="py-4 px-4 text-xs text-slate-600">
                                {req.reporter}
                              </td>
                              <td className="py-4 px-4 text-xs font-medium text-[#162338]">
                                <div className="flex items-center gap-2">
                                  <span>{req.assignedStaff}</span>
                                  {req.status !== "Rejected" && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAssigningRequest(req);
                                        setAssignStaffDraft(
                                          req.assignedStaff !== "Unassigned"
                                            ? req.assignedStaff
                                            : staffList.find(
                                                (s) =>
                                                  s.accountStatus === "Active"
                                              )?.name || ""
                                        );
                                        setAssignTargetDateDraft(
                                          req.targetCompletionDate ||
                                            "2026-12-15"
                                        );
                                        setAssignError(null);
                                      }}
                                      className="rounded-md bg-slate-100 hover:bg-slate-200 px-2 py-0.5 text-[10.5px] font-semibold text-[#162338] cursor-pointer"
                                    >
                                      {req.assignedStaff === "Unassigned"
                                        ? "Assign"
                                        : "Reassign"}
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="py-4 px-4 w-40">
                                <CustomDropdown
                                  compact
                                  value={req.status}
                                  onChange={(st) => {
                                    if (st === "Rejected") {
                                      setRejectingRequest(req);
                                      setRejectionReasonDraft(
                                        req.rejectionReason || ""
                                      );
                                      setRejectionError(null);
                                      return;
                                    }
                                    handleUpdateRepairRequest(req.id, {
                                      status: st as AdminRepairRequest["status"],
                                    });
                                  }}
                                  options={[...ALL_REPAIR_STATUSES]}
                                />
                              </td>
                              <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  {req.status === "Pending" && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleApproveRequest(req)}
                                        className="rounded-lg bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 cursor-pointer"
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRejectingRequest(req);
                                          setRejectionReasonDraft("");
                                          setRejectionError(null);
                                        }}
                                        className="rounded-lg bg-rose-50 hover:bg-rose-100 px-2.5 py-1 text-[11px] font-semibold text-rose-700 cursor-pointer"
                                      >
                                        Reject
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setViewingRequest(req)}
                                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#162338] hover:bg-slate-100 cursor-pointer"
                                  >
                                    Details
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingRequest(req)}
                                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleArchiveRequest(req)
                                    }
                                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-50 cursor-pointer"
                                  >
                                    {req.archived ? "Restore" : "Archive"}
                                  </button>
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

          {/* ==================== 3. USERS / STUDENTS VIEW (Legacy Hidden) ==================== */}
          {false && activeSection === "reports" && students.length < 0 && (
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Users / Students
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Oversee registered student accounts and their reporting
                    activity.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setAddingUserModal(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition-all cursor-pointer self-start sm:self-auto"
                >
                  <span>+ Add user</span>
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                  <table className="w-full text-left border-collapse min-w-[820px]">
                    <thead className="sticky top-0 z-10 bg-white border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-4 pl-6 pr-4">USER</th>
                        <th className="py-4 px-4">ACCOUNT STATUS</th>
                        <th className="py-4 px-4">REGISTRATION DATE</th>
                        <th className="py-4 px-4">REPORTS SUBMITTED</th>
                        <th className="py-4 px-4">LAST ACTIVITY</th>
                        <th className="py-4 pl-4 pr-6 text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {students.map((student) => (
                        <tr
                          key={student.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-4 pl-6 pr-4">
                            <div className="flex items-center gap-3.5">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eaf0f6] text-xs font-bold text-[#162338]">
                                {student.initials}
                              </div>
                              <div>
                                <p className="font-bold text-[#162338] text-[13.5px]">
                                  {student.name}
                                </p>
                                <p className="text-xs text-slate-400">
                                  {student.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            {student.status === "Active" ? (
                              <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                Disabled
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4 text-[13px] text-slate-600">
                            {student.registrationDate}
                          </td>
                          <td className="py-4 px-4 text-[13.5px] font-bold text-[#162338]">
                            {student.reportsSubmitted}
                          </td>
                          <td className="py-4 px-4 text-[13px] text-slate-600">
                            {student.lastActivity}
                          </td>
                          <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-3">
                              {/* View Eye Button (Opens Screenshot 3 Modal) */}
                              <button
                                type="button"
                                onClick={() => setViewingStudent(student)}
                                aria-label={`View ${student.name} details`}
                                title="View account details"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#162338] transition-colors cursor-pointer"
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.9"
                                  className="w-4 h-4"
                                >
                                  <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                                  <circle cx="12" cy="12" r="3" />
                                </svg>
                              </button>

                              {/* Edit Pencil Button */}
                              <button
                                type="button"
                                onClick={() => setEditingStudent(student)}
                                aria-label={`Edit ${student.name}`}
                                title="Edit information"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#162338] transition-colors cursor-pointer"
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.9"
                                  className="w-4 h-4"
                                >
                                  <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                                </svg>
                              </button>

                              {/* Disable / Enable Action */}
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleStudentStatus(student)
                                }
                                className={`text-[13px] font-semibold transition-colors cursor-pointer ${
                                  student.status === "Active"
                                    ? "text-[#c94a4a] hover:text-red-800"
                                    : "text-slate-700 hover:text-[#162338]"
                                }`}
                              >
                                {student.status === "Active"
                                  ? "Disable"
                                  : "Enable"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 4. LOCATIONS VIEW (Screenshot 4) ==================== */}
          {activeSection === "locations" && (
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Locations
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Manage campus buildings, rooms, and report coverage.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openAddLocationModal}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition-all cursor-pointer self-start sm:self-auto"
                >
                  <span>+ Add location</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {locations.map((loc) => (
                  <div
                    key={loc.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs flex flex-col justify-between transition-shadow hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf0f6] text-[#162338]">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-5 h-5"
                          >
                            <rect
                              width="16"
                              height="20"
                              x="4"
                              y="2"
                              rx="2"
                              ry="2"
                            />
                            <path d="M9 22v-4h6v4" />
                            <path d="M8 6h.01" />
                            <path d="M16 6h.01" />
                            <path d="M12 6h.01" />
                            <path d="M12 10h.01" />
                            <path d="M12 14h.01" />
                            <path d="M16 10h.01" />
                            <path d="M16 14h.01" />
                            <path d="M8 10h.01" />
                            <path d="M8 14h.01" />
                          </svg>
                        </div>

                        {loc.status === "Active" ? (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                            Disabled
                          </span>
                        )}
                      </div>

                      <h3 className="mt-5 text-[18px] font-bold text-[#162338]">
                        {loc.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {loc.subtitle}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 space-y-4">
                      {(() => {
                        const buildingReqs = repairRequests.filter(
                          (r) => !r.archived && r.location === loc.name
                        );
                        const totalCount =
                          buildingReqs.length || loc.associatedReports;
                        const pendingCount = buildingReqs.filter(
                          (r) =>
                            r.status === "Pending" ||
                            r.status === "Approved" ||
                            r.status === "Assigned" ||
                            r.status === "In Progress" ||
                            r.status === "On Hold"
                        ).length;
                        const completedCount = buildingReqs.filter(
                          (r) => r.status === "Completed"
                        ).length;
                        return (
                          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50/90 p-3 text-center">
                            <div>
                              <p className="text-lg font-bold text-[#162338] leading-none">
                                {totalCount}
                              </p>
                              <p className="mt-1 text-[10.5px] text-slate-500">
                                Total
                              </p>
                            </div>
                            <div>
                              <p className="text-lg font-bold text-amber-700 leading-none">
                                {pendingCount}
                              </p>
                              <p className="mt-1 text-[10.5px] text-slate-500">
                                Pending / Active
                              </p>
                            </div>
                            <div>
                              <p className="text-lg font-bold text-emerald-700 leading-none">
                                {completedCount}
                              </p>
                              <p className="mt-1 text-[10.5px] text-slate-500">
                                Completed
                              </p>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="flex items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => setViewingLocation(loc)}
                          className="rounded-lg bg-slate-100 hover:bg-slate-200 px-2.5 py-1 text-[11.5px] font-semibold text-[#162338] transition-colors cursor-pointer"
                        >
                          Repair History
                        </button>
                        <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingLocation(loc)}
                          title="View location coverage & repair history"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#162338] transition-colors cursor-pointer"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            className="w-4 h-4"
                          >
                            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditLocationModal(loc)}
                          title="Edit location"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#162338] transition-colors cursor-pointer"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            className="w-4 h-4"
                          >
                            <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleLocationStatus(loc)}
                          className={`text-[13px] font-semibold transition-colors cursor-pointer ${
                            loc.status === "Active"
                              ? "text-[#c94a4a] hover:text-red-800"
                              : "text-slate-700 hover:text-[#162338]"
                          }`}
                        >
                          {loc.status === "Active" ? "Disable" : "Enable"}
                        </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== 5. MAINTENANCE STAFF VIEW ==================== */}
          {activeSection === "maintenance-staff" && (
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Maintenance Staff
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Manage maintenance personnel profiles, University IDs,
                    workloads, and account statuses.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
                  <div className="w-52">
                    <CustomDropdown
                      compact
                      value={staffSpecialtyFilter}
                      onChange={setStaffSpecialtyFilter}
                      options={["All specialties", ...STAFF_SPECIALTIES]}
                      ariaLabel="Filter staff by specialty"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddingStaffModal(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-[13.5px] font-semibold text-white shadow-xs transition-all cursor-pointer"
                  >
                    <span>+ Add staff member</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <table className="w-full text-left border-collapse min-w-[920px]">
                    <thead className="sticky top-0 z-10 bg-slate-50/90 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-4 pl-6 pr-4">UNIVERSITY ID</th>
                        <th className="py-4 px-4">STAFF MEMBER</th>
                        <th className="py-4 px-4">DEPARTMENT &amp; SPECIALIZATION</th>
                        <th className="py-4 px-4">CONTACT INFO</th>
                        <th className="py-4 px-4">WORKLOAD</th>
                        <th className="py-4 px-4">STATUS</th>
                        <th className="py-4 pl-4 pr-6 text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {staffList
                        .filter(
                          (member) =>
                            staffSpecialtyFilter === "All specialties" ||
                            member.specialty === staffSpecialtyFilter
                        )
                        .map((member) => {
                          const activeWorkload =
                            staffWorkloadMap.get(member.name) ?? 0;
                          const overloaded =
                            activeWorkload >=
                            Math.max(1, Number(maxWorkloadThreshold) || 3);
                          return (
                            <tr
                              key={member.id}
                              className="hover:bg-slate-50/70 transition-colors"
                            >
                              <td className="py-4 pl-6 pr-4 font-mono text-xs font-bold text-[#162338]">
                                {member.universityId}
                              </td>
                              <td className="py-4 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eaf0f6] text-xs font-bold text-[#162338]">
                                    {member.initials}
                                  </div>
                                  <div>
                                    <p className="font-bold text-[#162338] text-[13.5px]">
                                      {member.name}
                                    </p>
                                    <p className="text-xs text-slate-400">
                                      {member.status}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-4 px-4">
                                <p className="text-xs font-semibold text-[#162338]">
                                  {member.specialty}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {member.department}
                                </p>
                              </td>
                              <td className="py-4 px-4 text-xs text-slate-600">
                                <p>{member.email}</p>
                                <p className="text-[11px] text-slate-400">
                                  {member.phone}
                                </p>
                              </td>
                              <td className="py-4 px-4 text-xs">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-[#162338]">
                                    {activeWorkload} active
                                  </span>
                                  {overloaded && (
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                      High
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400">
                                  {member.completedRepairs} completed
                                </p>
                              </td>
                              <td className="py-4 px-4">
                                <span
                                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    member.accountStatus === "Active"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-slate-200 text-slate-600"
                                  }`}
                                >
                                  {member.accountStatus}
                                </span>
                              </td>
                              <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setViewingStaff(member)}
                                    className="rounded-lg px-2 py-1 text-xs font-semibold text-[#162338] hover:bg-slate-100 cursor-pointer"
                                  >
                                    Profile
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingStaff(member)}
                                    className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleStaffAccountStatus(member)
                                    }
                                    className={`rounded-lg px-2 py-1 text-xs font-semibold cursor-pointer ${
                                      member.accountStatus === "Active"
                                        ? "text-[#c94a4a] hover:bg-red-50"
                                        : "text-emerald-700 hover:bg-emerald-50"
                                    }`}
                                  >
                                    {member.accountStatus === "Active"
                                      ? "Deactivate"
                                      : "Activate"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 5B. TASK ASSIGNMENTS VIEW ==================== */}
          {activeSection === "task-assignments" &&
            (() => {
              const threshold = Math.max(1, Number(maxWorkloadThreshold) || 3);
              const waitingRequests = repairRequests.filter(
                (r) =>
                  !r.archived &&
                  r.status !== "Completed" &&
                  r.status !== "Rejected" &&
                  (r.assignedStaff === "Unassigned" || r.status === "Approved")
              );
              const activeAssignments = repairRequests.filter(
                (r) =>
                  !r.archived &&
                  r.assignedStaff !== "Unassigned" &&
                  r.status !== "Completed" &&
                  r.status !== "Rejected"
              );

              const staffOverdueMap = new Map<string, number>();
              const staffBuildingsMap = new Map<string, Set<string>>();
              activeAssignments.forEach((req) => {
                if (isOverdueRequest(req)) {
                  staffOverdueMap.set(
                    req.assignedStaff,
                    (staffOverdueMap.get(req.assignedStaff) ?? 0) + 1
                  );
                }
                if (!staffBuildingsMap.has(req.assignedStaff)) {
                  staffBuildingsMap.set(req.assignedStaff, new Set());
                }
                staffBuildingsMap.get(req.assignedStaff)?.add(req.location);
              });

              const totalOverdueTasks = activeAssignments.filter((r) =>
                isOverdueRequest(r)
              ).length;
              const availableStaffCount = staffList.filter(
                (s) =>
                  s.accountStatus !== "Deactivated" &&
                  (staffWorkloadMap.get(s.name) ?? 0) === 0
              ).length;
              const busyStaffCount = staffList.filter(
                (s) =>
                  s.accountStatus !== "Deactivated" &&
                  (staffWorkloadMap.get(s.name) ?? 0) > 0
              ).length;

              const matchesStaffFilters = (member: MaintenanceStaffMember) => {
                const activeCount = staffWorkloadMap.get(member.name) ?? 0;
                const overdueCount = staffOverdueMap.get(member.name) ?? 0;
                const q = taSearch.trim().toLowerCase();
                if (q && !member.name.toLowerCase().includes(q)) return false;
                if (
                  taSpecialtyFilter !== "All specialties" &&
                  member.specialty !== taSpecialtyFilter
                ) {
                  return false;
                }
                if (taBuildingFilter !== "All buildings") {
                  const bSet = staffBuildingsMap.get(member.name);
                  const hasBuilding = bSet
                    ? Array.from(bSet).some((b) =>
                        b.toLowerCase().includes(taBuildingFilter.toLowerCase())
                      )
                    : false;
                  if (!hasBuilding) return false;
                }
                if (taStatusFilter === "Available" && activeCount > 0)
                  return false;
                if (taStatusFilter === "Busy" && activeCount === 0)
                  return false;
                if (taStatusFilter === "Overdue" && overdueCount === 0)
                  return false;
                if (
                  taStatusFilter === "Deactivated" &&
                  member.accountStatus !== "Deactivated"
                ) {
                  return false;
                }
                return true;
              };

              const sortStaff = (list: MaintenanceStaffMember[]) =>
                [...list].sort((a, b) => {
                  if (taSort === "overdue") {
                    const diff =
                      (staffOverdueMap.get(b.name) ?? 0) -
                      (staffOverdueMap.get(a.name) ?? 0);
                    if (diff !== 0) return diff;
                  }
                  if (taSort === "busiest") {
                    const diff =
                      (staffWorkloadMap.get(b.name) ?? 0) -
                      (staffWorkloadMap.get(a.name) ?? 0);
                    if (diff !== 0) return diff;
                  }
                  return a.name.localeCompare(b.name);
                });

              const filteredStaff = sortStaff(
                staffList.filter(matchesStaffFilters)
              );
              const busyOrOverdueStaff = filteredStaff.filter(
                (m) =>
                  (staffWorkloadMap.get(m.name) ?? 0) > 0 ||
                  (staffOverdueMap.get(m.name) ?? 0) > 0
              );
              const availableOnlyStaff = filteredStaff.filter(
                (m) =>
                  (staffWorkloadMap.get(m.name) ?? 0) === 0 &&
                  (staffOverdueMap.get(m.name) ?? 0) === 0
              );

              const priorityBadge = (
                priority: AdminRepairRequest["priority"]
              ) => {
                if (priority === "Urgent") {
                  return "bg-red-50 text-red-700 border-red-200";
                }
                if (priority === "High") {
                  return "bg-orange-50 text-orange-700 border-orange-200";
                }
                if (priority === "Medium") {
                  return "bg-amber-50 text-amber-800 border-amber-200";
                }
                return "bg-slate-100 text-slate-600 border-slate-200";
              };

              const renderStaffCard = (member: MaintenanceStaffMember) => {
                const activeCount = staffWorkloadMap.get(member.name) ?? 0;
                const overdueCount = staffOverdueMap.get(member.name) ?? 0;
                const overloaded = activeCount >= threshold;
                const pct = Math.min(100, (activeCount / threshold) * 100);
                const isDeactivated = member.accountStatus === "Deactivated";

                return (
                  <div
                    key={member.id}
                    onDragOver={(e) => {
                      if (!isDeactivated && draggedRequestId) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (isDeactivated || !draggedRequestId) return;
                      const req = waitingRequests.find(
                        (r) => r.id === draggedRequestId
                      );
                      setDraggedRequestId(null);
                      if (req) {
                        setAssigningRequest(req);
                        setAssignStaffDraft(member.name);
                        setAssignTargetDateDraft(
                          req.targetCompletionDate || "2026-12-15"
                        );
                        setAssignError(null);
                      }
                    }}
                    className={`group rounded-2xl border bg-white p-4 shadow-2xs transition-all hover:shadow-md ${
                      draggedRequestId && !isDeactivated
                        ? "border-dashed border-[#162338]/50 hover:border-[#d4a843]"
                        : overloaded
                        ? "border-amber-300 bg-amber-50/20"
                        : "border-slate-200/85"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eaf0f6] text-xs font-bold text-[#162338]">
                          {member.initials}
                          {overdueCount > 0 && (
                            <span
                              title={`${overdueCount} overdue task(s)`}
                              className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#162338]">
                            {member.name}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {member.specialty}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          isDeactivated
                            ? "border-slate-200 bg-slate-100 text-slate-600"
                            : activeCount > 0
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {isDeactivated
                          ? "Deactivated"
                          : activeCount > 0
                          ? "Busy"
                          : "Available"}
                      </span>
                    </div>

                    {/* Thin Workload Bar */}
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">
                          Workload{" "}
                          <span className="font-bold text-[#162338]">
                            {activeCount}/{threshold}
                          </span>
                        </span>
                        {overdueCount > 0 && (
                          <span className="font-semibold text-red-600">
                            {overdueCount} overdue
                          </span>
                        )}
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${
                            overdueCount > 0
                              ? "bg-red-500"
                              : overloaded
                              ? "bg-amber-500"
                              : activeCount > 0
                              ? "bg-[#162338]"
                              : "bg-emerald-500"
                          }`}
                          style={{ width: `${Math.max(activeCount > 0 ? 18 : 0, pct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <span className="font-mono text-[10.5px] text-slate-400">
                        {member.universityId}
                      </span>
                      <button
                        type="button"
                        disabled={isDeactivated || waitingRequests.length === 0}
                        onClick={() => {
                          const nextReq = waitingRequests[0];
                          if (!nextReq) return;
                          setAssigningRequest(nextReq);
                          setAssignStaffDraft(member.name);
                          setAssignTargetDateDraft(
                            nextReq.targetCompletionDate || "2026-12-15"
                          );
                          setAssignError(null);
                        }}
                        className="rounded-lg bg-[#162338] hover:bg-[#1f314d] disabled:opacity-40 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                      >
                        Assign
                      </button>
                    </div>
                  </div>
                );
              };

              const waitingPanelContent = (
                <div className="rounded-2xl border border-slate-200/85 bg-white shadow-2xs overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
                    <div>
                      <h2 className="text-sm font-bold text-[#162338]">
                        Approved requests waiting
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Click Assign or drag onto a staff card
                      </p>
                    </div>
                    <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                      {waitingRequests.length}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                    {waitingRequests.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400">
                        All approved requests are currently assigned.
                      </div>
                    ) : (
                      waitingRequests.map((req) => (
                        <div
                          key={req.id}
                          draggable
                          onDragStart={() => setDraggedRequestId(req.id)}
                          onDragEnd={() => setDraggedRequestId(null)}
                          className="p-4 space-y-2 hover:bg-slate-50/80 transition-colors cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#c89d3c]">
                              {req.id}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${priorityBadge(
                                req.priority
                              )}`}
                            >
                              {req.priority}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-[#162338] leading-snug">
                            {req.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {req.location}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[10.5px] text-slate-400">
                              Target: {req.targetCompletionDate || "Not set"}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setAssigningRequest(req);
                                setAssignStaffDraft(
                                  staffList.find(
                                    (s) => s.accountStatus === "Active"
                                  )?.name || ""
                                );
                                setAssignTargetDateDraft(
                                  req.targetCompletionDate || "2026-12-15"
                                );
                                setAssignError(null);
                                setTaMobileDrawerOpen(false);
                              }}
                              className="rounded-lg bg-[#162338] hover:bg-[#1f314d] px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              Assign
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );

              return (
                <div className="mx-auto max-w-7xl space-y-6">
                  {/* Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                    <div>
                      <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                        Task Assignments
                      </h1>
                      <p className="mt-0.5 text-sm text-slate-600">
                        Assign approved requests, set target completion dates,
                        monitor overdue tasks, and balance staff workloads.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTaMobileDrawerOpen(true)}
                      className="xl:hidden inline-flex items-center gap-2 rounded-xl bg-[#162338] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer self-start sm:self-auto"
                    >
                      <span>Approved requests waiting</span>
                      <span className="rounded-full bg-[#d4a843] px-2 py-0.5 text-[10.5px] font-bold text-[#162338]">
                        {waitingRequests.length}
                      </span>
                    </button>
                  </div>

                  {/* 1. Summary Strip (5 Colored-Top-Border Stat Cards) */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {[
                      {
                        label: "Total Staff",
                        value: staffList.length,
                        border: "border-t-[#162338]",
                        color: "text-[#162338]",
                      },
                      {
                        label: "Available",
                        value: availableStaffCount,
                        border: "border-t-emerald-600",
                        color: "text-emerald-700",
                      },
                      {
                        label: "Busy",
                        value: busyStaffCount,
                        border: "border-t-amber-500",
                        color: "text-amber-700",
                      },
                      {
                        label: "Overdue Tasks",
                        value: totalOverdueTasks,
                        border: "border-t-red-600",
                        color: "text-red-700",
                      },
                      {
                        label: "Awaiting Assignment",
                        value: waitingRequests.length,
                        border: "border-t-blue-600",
                        color: "text-blue-700",
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className={`rounded-2xl border border-slate-200/85 border-t-4 ${stat.border} bg-white p-4 shadow-2xs`}
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {stat.label}
                        </p>
                        <p className={`mt-1.5 text-2xl font-bold ${stat.color}`}>
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* 2. Main 2-Column Layout */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    <div className="xl:col-span-8 space-y-5">
                      {/* Toolbar */}
                      <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-2xs flex flex-wrap items-center gap-3">
                        <div className="flex-1 min-w-[180px]">
                          <input
                            type="text"
                            value={taSearch}
                            onChange={(e) => setTaSearch(e.target.value)}
                            placeholder="Search staff by name..."
                            className="w-full h-9 rounded-xl border border-slate-200 px-3.5 text-xs text-slate-800 focus:border-[#162338] focus:outline-none"
                          />
                        </div>
                        <div className="w-36">
                          <CustomDropdown
                            compact
                            value={taStatusFilter}
                            onChange={setTaStatusFilter}
                            options={[
                              "All",
                              "Available",
                              "Busy",
                              "Overdue",
                              "Deactivated",
                            ]}
                          />
                        </div>
                        <div className="w-44">
                          <CustomDropdown
                            compact
                            value={taSpecialtyFilter}
                            onChange={setTaSpecialtyFilter}
                            options={["All specialties", ...STAFF_SPECIALTIES]}
                          />
                        </div>
                        <div className="w-36">
                          <CustomDropdown
                            compact
                            value={taBuildingFilter}
                            onChange={setTaBuildingFilter}
                            options={[
                              "All buildings",
                              "Main",
                              "Science",
                              "Engineering",
                              "Library",
                            ]}
                          />
                        </div>
                        <div className="w-40">
                          <CustomDropdown
                            compact
                            value={
                              taSort === "busiest"
                                ? "Sort: Busiest First"
                                : taSort === "overdue"
                                ? "Sort: Most Overdue"
                                : "Sort: A–Z"
                            }
                            onChange={(v) =>
                              setTaSort(
                                v.includes("Overdue")
                                  ? "overdue"
                                  : v.includes("A–Z")
                                  ? "alpha"
                                  : "busiest"
                              )
                            }
                            options={[
                              "Sort: Busiest First",
                              "Sort: Most Overdue",
                              "Sort: A–Z",
                            ]}
                          />
                        </div>
                      </div>

                      {/* Busy / Overdue Staff Group */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between px-1">
                          <h2 className="text-sm font-bold text-[#162338]">
                            Busy &amp; Overdue Personnel ({busyOrOverdueStaff.length})
                          </h2>
                        </div>
                        {busyOrOverdueStaff.length === 0 ? (
                          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center text-xs text-slate-400">
                            No staff members currently match the busy/overdue
                            filter.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {busyOrOverdueStaff.map(renderStaffCard)}
                          </div>
                        )}
                      </div>

                      {/* Collapsible Available (N) Section */}
                      <div className="rounded-2xl border border-slate-200/85 bg-white shadow-2xs overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setTaAvailableExpanded((prev) => !prev)
                          }
                          className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                            <span className="text-sm font-bold text-[#162338]">
                              Available ({availableOnlyStaff.length})
                            </span>
                          </div>
                          <span className="text-xs font-semibold text-[#162338]">
                            {taAvailableExpanded ? "▾ Collapse" : "▸ Expand"}
                          </span>
                        </button>
                        {taAvailableExpanded && (
                          <div className="p-4 pt-1 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {availableOnlyStaff.map(renderStaffCard)}
                          </div>
                        )}
                      </div>

                      {/* Ongoing & Overdue Assignments Table */}
                      <div className="rounded-2xl border border-slate-200/85 bg-white shadow-2xs overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100">
                          <h2 className="text-[15.5px] font-bold text-[#162338]">
                            Ongoing &amp; Overdue Assignments
                          </h2>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Monitor active assignments, target completion dates,
                            and reassign if needed.
                          </p>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50/90 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                              <tr>
                                <th className="py-3.5 pl-6 pr-4">REQUEST</th>
                                <th className="py-3.5 px-4">ASSIGNED STAFF</th>
                                <th className="py-3.5 px-4">TARGET DATE</th>
                                <th className="py-3.5 px-4">STATUS</th>
                                <th className="py-3.5 pl-4 pr-6 text-right">
                                  ACTION
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                              {activeAssignments.map((req) => {
                                const overdue = isOverdueRequest(req);
                                return (
                                  <tr
                                    key={req.id}
                                    className="hover:bg-slate-50/70"
                                  >
                                    <td className="py-4 pl-6 pr-4">
                                      <p className="font-bold text-[#162338] text-xs">
                                        {req.title}
                                      </p>
                                      <p className="text-[11px] text-slate-400 font-mono">
                                        <span className="text-[#c89d3c] font-bold">
                                          {req.id}
                                        </span>{" "}
                                        · {req.location}
                                      </p>
                                    </td>
                                    <td className="py-4 px-4 text-xs font-semibold text-[#162338]">
                                      {req.assignedStaff}
                                    </td>
                                    <td className="py-4 px-4 text-xs whitespace-nowrap">
                                      <span
                                        className={
                                          overdue
                                            ? "font-bold text-red-700"
                                            : "text-slate-600"
                                        }
                                      >
                                        {req.targetCompletionDate || "Not set"}
                                      </span>
                                      {overdue && (
                                        <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                          Overdue
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-4 px-4">
                                      <RepairStatusPill status={req.status} />
                                    </td>
                                    <td className="py-4 pl-4 pr-6 text-right">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAssigningRequest(req);
                                          setAssignStaffDraft(
                                            req.assignedStaff
                                          );
                                          setAssignTargetDateDraft(
                                            req.targetCompletionDate ||
                                              "2026-12-15"
                                          );
                                          setAssignError(null);
                                        }}
                                        className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-[#162338] hover:bg-slate-50 cursor-pointer"
                                      >
                                        Reassign
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>

                    {/* Desktop Sticky Side Panel: Approved Requests Waiting */}
                    <div className="hidden xl:block xl:col-span-4 xl:sticky xl:top-4">
                      {waitingPanelContent}
                    </div>
                  </div>

                  {/* Mobile Collapsible Drawer for Approved Requests Waiting */}
                  {taMobileDrawerOpen && (
                    <div
                      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-2xs xl:hidden"
                      onClick={() => setTaMobileDrawerOpen(false)}
                    >
                      <div
                        className="h-full w-full max-w-sm bg-[#f4f7fb] p-4 overflow-y-auto shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Queue Drawer
                          </span>
                          <button
                            type="button"
                            onClick={() => setTaMobileDrawerOpen(false)}
                            className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-600 border border-slate-200 cursor-pointer"
                          >
                            Close ✕
                          </button>
                        </div>
                        {waitingPanelContent}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

          {/* ==================== 5C. NOTIFICATIONS MANAGEMENT VIEW ==================== */}
          {activeSection === "notifications" && (
            <div className="mx-auto max-w-5xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Notifications
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Real-time alerts for submissions, approvals, assignments,
                    overdue repairs, and completions.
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
                    All ({adminNotifications.length})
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
                    Unread ({unreadNotificationsCount})
                  </button>
                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setAdminNotifications((prev) =>
                          prev.map((n) => ({ ...n, read: true }))
                        )
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#162338] hover:bg-slate-50 cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs divide-y divide-slate-100 overflow-hidden">
                {adminNotifications
                  .filter((n) =>
                    notifTabFilter === "unread" ? !n.read : true
                  )
                  .map((notif) => (
                    <div
                      key={notif.id}
                      className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        notif.read ? "bg-white" : "bg-[#f8fafc]"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {!notif.read && (
                            <span className="h-2 w-2 rounded-full bg-[#d4a843]" />
                          )}
                          <span className="rounded-md bg-[#eaf0f6] px-2 py-0.5 text-[10px] font-bold uppercase text-[#162338]">
                            {notif.type}
                          </span>
                          <p className="text-sm font-bold text-[#162338]">
                            {notif.title}
                          </p>
                        </div>
                        <p className="text-xs text-slate-600">
                          {notif.message}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Request: {notif.requestId} · {notif.timestamp}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!notif.read && (
                          <button
                            type="button"
                            onClick={() =>
                              setAdminNotifications((prev) =>
                                prev.map((n) =>
                                  n.id === notif.id ? { ...n, read: true } : n
                                )
                              )
                            }
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setAdminNotifications((prev) =>
                              prev.map((n) =>
                                n.id === notif.id ? { ...n, read: true } : n
                              )
                            );
                            const matched = repairRequests.find(
                              (r) => r.id === notif.requestId
                            );
                            if (matched) {
                              setViewingRequest(matched);
                            } else {
                              navigateTo("reports");
                            }
                          }}
                          className="rounded-lg bg-[#162338] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1f314d] cursor-pointer"
                        >
                          Open Request →
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ==================== 5D. REPORTS & ANALYTICS VIEW ==================== */}
          {activeSection === "analytics" && (
            <AdminAnalyticsView
              repairRequests={repairRequests}
              locations={locations}
              staffList={staffList}
              todayIso={TODAY_ISO}
              onSelectRequest={(req) => setViewingRequest(req)}
            />
          )}

          {/* ==================== 6. ACTIVITY LOGS VIEW ==================== */}
          {activeSection === "activity-logs" && (
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                    Activity Logs
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Immutable, automatically recorded audit trail of system
                    actions.
                  </p>
                </div>

                <div className="w-48">
                  <CustomDropdown
                    compact
                    value={activityFilter}
                    onChange={setActivityFilter}
                    options={[
                      "All activity",
                      "Submitted",
                      "Assignment",
                      "Status update",
                      "Completed",
                      "System",
                      "Account",
                    ]}
                    ariaLabel="Filter activity"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
                <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                  <table className="w-full text-left border-collapse min-w-[820px]">
                    <thead className="sticky top-0 z-10 bg-white border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-4 pl-6 pr-4">USER ID</th>
                        <th className="py-4 px-4">USER NAME</th>
                        <th className="py-4 px-4">ACTION PERFORMED</th>
                        <th className="py-4 px-4">RELATED REQUEST</th>
                        <th className="py-4 px-4">DATE &amp; TIME</th>
                        <th className="py-4 pl-4 pr-6 text-right">INSPECT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredActivityLogs.map((log) => (
                        <tr
                          key={log.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-4 pl-6 pr-4 font-mono text-xs font-semibold text-slate-600">
                            {log.userId || "USR-SYS"}
                          </td>
                          <td className="py-4 px-4 text-xs font-semibold text-[#162338]">
                            {log.userName || log.actor}
                          </td>
                          <td className="py-4 px-4">
                            <p className="font-bold text-[#162338] text-[13px]">
                              {log.title}
                            </p>
                            <span className="inline-block mt-0.5 rounded bg-[#eaf0f6] px-2 py-0.5 text-[10px] font-semibold text-[#162338]">
                              {log.category}
                            </span>
                          </td>
                          <td className="py-4 px-4 font-mono text-xs text-slate-600">
                            {log.relatedRequestId || "—"}
                          </td>
                          <td className="py-4 px-4 text-[12.5px] text-slate-600">
                            {log.dateTime}
                          </td>
                          <td className="py-4 pl-4 pr-6 text-right">
                            <button
                              type="button"
                              onClick={() => setViewingLog(log)}
                              title="Preview"
                              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[#162338] hover:bg-slate-100 cursor-pointer"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 6B. MY PROFILE VIEW ==================== */}
          {activeSection === "profile" && (
            <div className="mx-auto max-w-4xl space-y-6">
              <div className="rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                  My Profile
                </h1>
                <p className="mt-0.5 text-sm text-slate-600">
                  Manage your administrator profile, credentials, and account
                  status.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => adminAvatarInputRef.current?.click()}
                      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#d4a843] text-lg font-bold text-[#162338] cursor-pointer"
                    >
                      {adminProfile.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={adminProfile.avatarUrl}
                          alt={adminProfile.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        adminProfile.initials
                      )}
                    </button>
                    <div>
                      <h2 className="text-lg font-bold text-[#162338]">
                        {adminProfile.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {adminProfile.email} · {adminProfile.role}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                        ID: ADM-2026-001 · {adminProfile.department}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminDraftName(adminProfile.name);
                        setAdminDraftEmail(adminProfile.email);
                        setAdminProfileModal("edit");
                      }}
                      className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      Edit Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminProfileModal("password")}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#162338] hover:bg-slate-50 cursor-pointer"
                    >
                      Change Password
                    </button>
                  </div>
                </div>
              </div>

              <AccountDeactivationCard
                roleLabel="Administrator"
                accountName={adminProfile.name}
                accountEmail={adminProfile.email}
                onConfirmDeactivate={() => {
                  appendActivityLog(
                    "Administrator account deactivated",
                    "Account",
                    `Administrator **${adminProfile.name}** deactivated their account.`,
                    `DEACT-${TODAY_ISO}`
                  );
                  onSignOut();
                }}
              />
            </div>
          )}

          {/* ==================== 7. SETTINGS VIEW (Screenshot 6) ==================== */}
          {activeSection === "settings" && (
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200/75 px-6 py-4 shadow-2xs">
                <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
                  Settings
                </h1>
                <p className="mt-0.5 text-sm text-slate-600">
                  Manage administrator preferences and system defaults.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: System preferences + Change password */}
                <div className="lg:col-span-8 space-y-6">
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-2xs">
                    <h2 className="text-[16px] font-bold text-[#162338]">
                      System preferences
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Configure repair request handling defaults.
                    </p>

                    <form
                      onSubmit={handleSaveSystemPreferences}
                      className="mt-6 space-y-6"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                        <div>
                          <label className="block text-xs font-bold text-[#162338] mb-2">
                            Default repair status
                          </label>
                          <CustomDropdown
                            value={defaultRepairStatus}
                            onChange={setDefaultRepairStatus}
                            options={["Pending", "Approved", "In Progress"]}
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#162338] mb-2">
                            Activity log retention
                          </label>
                          <CustomDropdown
                            value={logRetention}
                            onChange={setLogRetention}
                            options={[
                              "12 months",
                              "6 months",
                              "24 months",
                              "36 months",
                            ]}
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#162338] mb-2">
                            Staff overload threshold
                          </label>
                          <CustomDropdown
                            value={maxWorkloadThreshold}
                            onChange={setMaxWorkloadThreshold}
                            options={["2", "3", "4", "5"]}
                          />
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-5 space-y-3">
                        <p className="text-xs font-bold text-[#162338]">
                          Notification Preferences
                        </p>
                        <label className="flex items-center justify-between rounded-xl border border-slate-200/80 px-4 py-3 text-xs cursor-pointer">
                          <span className="font-medium text-slate-700">
                            Alert administrators when assigned tasks become
                            overdue
                          </span>
                          <input
                            type="checkbox"
                            checked={notifOverdueEnabled}
                            onChange={(e) =>
                              setNotifOverdueEnabled(e.target.checked)
                            }
                            className="h-4 w-4 accent-[#162338]"
                          />
                        </label>
                        <label className="flex items-center justify-between rounded-xl border border-slate-200/80 px-4 py-3 text-xs cursor-pointer">
                          <span className="font-medium text-slate-700">
                            Send email digest for new student repair submissions
                          </span>
                          <input
                            type="checkbox"
                            checked={notifEmailEnabled}
                            onChange={(e) =>
                              setNotifEmailEnabled(e.target.checked)
                            }
                            className="h-4 w-4 accent-[#162338]"
                          />
                        </label>
                      </div>

                      <div className="border-t border-slate-100 pt-5 flex justify-end">
                        <button
                          type="submit"
                          className="rounded-xl bg-[#162338] hover:bg-[#1f314d] active:scale-[0.99] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition-all cursor-pointer"
                        >
                          Save changes
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Card 1B: Manage Administrator Accounts & Role-Based Permissions */}
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-2xs space-y-5">
                    <div>
                      <h2 className="text-[16px] font-bold text-[#162338]">
                        Administrator Accounts &amp; Role-Based Permissions
                      </h2>
                      <p className="mt-1 text-xs text-slate-400">
                        Manage administrative roles, access levels, and add
                        authorized administrators.
                      </p>
                    </div>

                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                      {adminAccounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-bold text-[#162338]">
                                {acc.name}
                              </p>
                              <span className="rounded-full bg-[#eaf0f6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#162338]">
                                {acc.role}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {acc.email} · {acc.id}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {acc.permissions.map((perm) => (
                                <span
                                  key={perm}
                                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                                >
                                  {perm}
                                </span>
                              ))}
                            </div>
                          </div>
                          <span
                            className={`self-start sm:self-center rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                              acc.status === "Active"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {acc.status}
                          </span>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={handleAddAdminAccount}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100"
                    >
                      <input
                        type="text"
                        required
                        value={newAdminName}
                        onChange={(e) => setNewAdminName(e.target.value)}
                        placeholder="Admin full name"
                        className="h-9 rounded-xl border border-slate-200 px-3 text-xs text-slate-800"
                      />
                      <input
                        type="email"
                        required
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="admin@jdjs.edu"
                        className="h-9 rounded-xl border border-slate-200 px-3 text-xs text-slate-800"
                      />
                      <CustomDropdown
                        compact
                        value={newAdminRole}
                        onChange={(v) =>
                          setNewAdminRole(v as AdminAccountRecord["role"])
                        }
                        options={[
                          "Super Admin",
                          "Operations Admin",
                          "Reviewer",
                        ]}
                      />
                      <button
                        type="submit"
                        className="h-9 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 text-xs font-semibold text-white cursor-pointer"
                      >
                        + Add Admin
                      </button>
                    </form>
                  </div>

                  {/* Card 2: Change password */}
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-2xs">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="text-[16px] font-bold text-[#162338]">
                          Change password
                        </h2>
                        <p className="mt-1 text-xs text-slate-400">
                          Update your administrator account password.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setShowAdminPasswords((prev) => !prev)
                        }
                        className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors cursor-pointer"
                      >
                        {showAdminPasswords ? "Hide" : "Show"}
                      </button>
                    </div>

                    <form
                      onSubmit={(e) => handleAdminPasswordSubmit(e, false)}
                      className="mt-6 space-y-5"
                    >
                      {adminPasswordError && (
                        <div
                          role="alert"
                          className="rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-xs font-medium text-red-700"
                        >
                          {adminPasswordError}
                        </div>
                      )}
                      {adminPasswordSuccess && (
                        <div
                          role="status"
                          className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs font-medium text-emerald-700"
                        >
                          {adminPasswordSuccess}
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="settings-admin-current-password"
                          className="block text-xs font-bold text-[#162338] mb-2"
                        >
                          Current password
                        </label>
                        <input
                          id="settings-admin-current-password"
                          type={showAdminPasswords ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter current password"
                          className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label
                            htmlFor="settings-admin-new-password"
                            className="block text-xs font-bold text-[#162338] mb-2"
                          >
                            New password
                          </label>
                          <input
                            id="settings-admin-new-password"
                            type={showAdminPasswords ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="At least 6 characters"
                            className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="settings-admin-confirm-password"
                            className="block text-xs font-bold text-[#162338] mb-2"
                          >
                            Confirm new password
                          </label>
                          <input
                            id="settings-admin-confirm-password"
                            type={showAdminPasswords ? "text" : "password"}
                            value={confirmAdminPassword}
                            onChange={(e) =>
                              setConfirmAdminPassword(e.target.value)
                            }
                            placeholder="Re-enter new password"
                            className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-5 flex justify-end">
                        <button
                          type="submit"
                          disabled={isUpdatingAdminPassword}
                          className="rounded-xl bg-[#162338] hover:bg-[#1f314d] active:scale-[0.99] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition-all cursor-pointer disabled:opacity-60"
                        >
                          {isUpdatingAdminPassword
                            ? "Updating..."
                            : "Update password"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>

                {/* Right Card: Administrator access */}
                <div className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-7 shadow-2xs space-y-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf0f6] text-[#162338]">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      className="w-5 h-5"
                    >
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  </div>

                  <div>
                    <h2 className="text-[16px] font-bold text-[#162338]">
                      Administrator access
                    </h2>
                    <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                      Your account has full access to users, repair reports,
                      staff assignments, locations, and system activity.
                    </p>
                  </div>

                  <div className="pt-2 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminDraftName(adminProfile.name);
                        setAdminDraftEmail(adminProfile.email);
                        setAdminProfileModal("edit");
                      }}
                      className="w-full rounded-xl bg-[#162338] hover:bg-[#1f314d] py-2.5 px-4 text-[13px] font-semibold text-white transition-colors cursor-pointer"
                    >
                      Edit profile & photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminProfileModal("password")}
                      className="w-full rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2.5 px-4 text-[13px] font-semibold text-[#162338] transition-colors cursor-pointer"
                    >
                      Manage account security
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
          </main>
        </div>
      </div>

      {/* ==================== MODAL 1: STUDENT ACCOUNT DETAILS (Screenshot 3 Verbatim!) ==================== */}
      {viewingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setViewingStudent(null)}
        >
          <div
            className="w-full max-w-[520px] rounded-2xl bg-white p-7 shadow-2xl border border-slate-200/90"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <h2 className="text-xl font-bold text-[#162338]">
                  {viewingStudent.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Student account details
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Avatar + Name + Email */}
            <div className="py-5 space-y-6">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#eaf0f6] text-sm font-bold text-[#162338]">
                  {viewingStudent.initials}
                </div>
                <div>
                  <p className="text-[15px] font-bold text-[#162338]">
                    {viewingStudent.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {viewingStudent.email}
                  </p>
                </div>
              </div>

              {/* 2x2 Metadata Grid */}
              <div className="grid grid-cols-2 gap-y-5 gap-x-6">
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    ACCOUNT STATUS
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {viewingStudent.status}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    REGISTRATION DATE
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {viewingStudent.registrationDate}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    REPORTS SUBMITTED
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {viewingStudent.reportsSubmitted} reports
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    LAST ACTIVITY
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {viewingStudent.lastActivity}
                  </p>
                </div>
              </div>

              {/* Submitted Requests Section */}
              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-bold text-[#162338] mb-3">
                  Submitted Requests
                </h3>
                {viewingStudent.submittedRequests.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 px-4 py-4 text-xs text-slate-400">
                    No submitted repair requests.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {viewingStudent.submittedRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#162338]">
                            {req.title}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {req.id} · {req.location} · {req.date}
                          </p>
                        </div>
                        <span className="font-semibold text-slate-700">
                          {req.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = viewingStudent;
                  setViewingStudent(null);
                  setEditingStudent(target);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="w-3.5 h-3.5"
                >
                  <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                </svg>
                <span>Edit information</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: EDIT STUDENT INFORMATION ==================== */}
      {editingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setEditingStudent(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#162338]">
                Edit Student Account
              </h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSaveEditedStudent}
              className="mt-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editingStudent.name}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      name: e.target.value,
                    })
                  }
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={editingStudent.email}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      email: e.target.value,
                    })
                  }
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  Account Status
                </label>
                <CustomDropdown
                  compact
                  value={editingStudent.status}
                  onChange={(val) =>
                    setEditingStudent({
                      ...editingStudent,
                      status: val as StudentUser["status"],
                    })
                  }
                  options={["Active", "Disabled"]}
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: ADD NEW USER ==================== */}
      {addingUserModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setAddingUserModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#162338]">
                Add Student / Campus User
              </h3>
              <button
                type="button"
                onClick={() => setAddingUserModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddStudent} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="e.g., Nico Lim"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  University Email
                </label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="e.g., nico.lim@students.edu"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  Department
                </label>
                <CustomDropdown
                  compact
                  value={newUserDept}
                  onChange={setNewUserDept}
                  options={[
                    "College of Computing & Information Sciences",
                    "College of Engineering & Architecture",
                    "College of Arts & Sciences",
                    "College of Business & Accountancy",
                  ]}
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddingUserModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Add user
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 4: VIEW / EDIT / ADD LOCATION ==================== */}
      {viewingLocation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setViewingLocation(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-xl font-bold text-[#162338]">
                  {viewingLocation.name}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {viewingLocation.subtitle} · {viewingLocation.floors}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingLocation(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-5 space-y-5">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-xs">
                <span className="text-slate-500">Coverage Status</span>
                <span className="font-bold text-[#162338]">
                  {viewingLocation.status} (
                  {
                    repairRequests.filter(
                      (r) => !r.archived && r.location === viewingLocation.name
                    ).length
                  }{" "}
                  repair records)
                </span>
              </div>

              <div className="rounded-xl border border-slate-200/80 p-4">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Facility Coverage Notes (Markdown)
                </p>
                <MarkdownRenderer content={viewingLocation.notesMarkdown} />
              </div>

              {/* Building Repair History (per-building maintenance records) */}
              {(() => {
                const buildingHistory = repairRequests.filter(
                  (r) => !r.archived && r.location === viewingLocation.name
                );
                return (
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
                      <div>
                        <h4 className="text-sm font-bold text-[#162338]">
                          {viewingLocation.name} – Repair History
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Recent maintenance records
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {buildingHistory.length}{" "}
                        {buildingHistory.length === 1 ? "record" : "records"}
                      </span>
                    </div>

                    {buildingHistory.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">
                        No repair history recorded for this building yet.
                      </p>
                    ) : (
                      <ol className="divide-y divide-slate-200/70">
                        {buildingHistory.map((item, idx) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setViewingLocation(null);
                                setViewingRequest(item);
                              }}
                              className="w-full py-2.5 flex items-start gap-3 text-left hover:bg-white rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
                            >
                              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#eaf0f6] text-[11px] font-bold text-[#162338]">
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#162338] truncate">
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {item.category || viewingLocation.subtitle} ·{" "}
                                  <span className="font-semibold text-[#162338]">
                                    {item.status}
                                  </span>
                                </p>
                                <p className="text-[10.5px] text-slate-400 mt-0.5">
                                  {item.submittedDateIso || item.submittedAt} ·{" "}
                                  {item.id}
                                </p>
                              </div>
                            </button>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setViewingLocation(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = viewingLocation;
                  setViewingLocation(null);
                  openEditLocationModal(target);
                }}
                className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Edit location
              </button>
            </div>
          </div>
        </div>
      )}

      {editingLocation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={requestCloseEditLocation}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              requestCloseEditLocation();
            }
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#162338]">
                Edit Campus Location
              </h3>
              <button
                type="button"
                onClick={requestCloseEditLocation}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {locationUnsavedWarning && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="font-semibold">
                  You have unsaved changes. Discard changes and close?
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLocationUnsavedWarning(false)}
                    className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 cursor-pointer"
                  >
                    Keep Editing
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingLocation(null);
                      setEditingLocationInitial(null);
                      setLocationUnsavedWarning(false);
                      setLocationFormError(null);
                    }}
                    className="rounded-lg bg-amber-700 px-2.5 py-1 font-semibold text-white cursor-pointer"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {locationFormError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {locationFormError}
              </div>
            )}
            {locationFormSuccess && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700"
              >
                {locationFormSuccess}
              </div>
            )}

            <form
              onSubmit={handleSaveEditedLocation}
              className="mt-5 space-y-4"
              noValidate
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[#162338]">
                    Building / Location Name *
                  </label>
                  <span className="text-[10.5px] text-slate-400">
                    {editingLocation.name.length}/80
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={80}
                  disabled={isSavingLocation}
                  value={editingLocation.name}
                  onChange={(e) => {
                    setLocationUnsavedWarning(false);
                    setEditingLocation({
                      ...editingLocation,
                      name: e.target.value,
                    });
                  }}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[#162338]">
                    Rooms / Coverage Subtitle *
                  </label>
                  <span className="text-[10.5px] text-slate-400">
                    {editingLocation.subtitle.length}/120
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={120}
                  disabled={isSavingLocation}
                  value={editingLocation.subtitle}
                  onChange={(e) => {
                    setLocationUnsavedWarning(false);
                    setEditingLocation({
                      ...editingLocation,
                      subtitle: e.target.value,
                    });
                  }}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[#162338]">
                    Coverage Notes (Markdown)
                  </label>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-[10.5px] ${
                        editingLocation.notesMarkdown.length >= 900
                          ? "text-amber-700 font-semibold"
                          : "text-slate-400"
                      }`}
                    >
                      {editingLocation.notesMarkdown.length}/1000
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLocationNotesPreview((prev) => !prev)
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[#162338] transition-colors cursor-pointer"
                    >
                      {locationNotesPreview ? "Edit Markdown" : "Preview"}
                    </button>
                  </div>
                </div>
                {locationNotesPreview ? (
                  <div className="min-h-[104px] max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                    {editingLocation.notesMarkdown.trim() ? (
                      <MarkdownRenderer
                        content={editingLocation.notesMarkdown}
                      />
                    ) : (
                      <p className="text-slate-400 italic">
                        Nothing to preview yet.
                      </p>
                    )}
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    maxLength={1000}
                    disabled={isSavingLocation}
                    value={editingLocation.notesMarkdown}
                    onChange={(e) => {
                      setLocationUnsavedWarning(false);
                      setEditingLocation({
                        ...editingLocation,
                        notesMarkdown: e.target.value,
                      });
                    }}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        handleSaveEditedLocation(e);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:border-[#162338] focus:outline-none"
                  />
                )}
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-slate-400">
                  Press Esc to close · Enter to save
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSavingLocation}
                    onClick={requestCloseEditLocation}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingLocation}
                    className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  >
                    {isSavingLocation ? "Saving..." : "Save location"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {addingLocationModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={requestCloseAddLocation}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              requestCloseAddLocation();
            }
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#162338]">
                Add Campus Location
              </h3>
              <button
                type="button"
                onClick={requestCloseAddLocation}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {locationUnsavedWarning && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="font-semibold">
                  You have unsaved changes. Discard and close?
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLocationUnsavedWarning(false)}
                    className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 cursor-pointer"
                  >
                    Keep Editing
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingLocationModal(false);
                      setLocationUnsavedWarning(false);
                      setLocationFormError(null);
                    }}
                    className="rounded-lg bg-amber-700 px-2.5 py-1 font-semibold text-white cursor-pointer"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {locationFormError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {locationFormError}
              </div>
            )}
            {locationFormSuccess && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700"
              >
                {locationFormSuccess}
              </div>
            )}

            <form
              onSubmit={handleAddLocation}
              className="mt-5 space-y-4"
              noValidate
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[#162338]">
                    Building / Facility Name *
                  </label>
                  <span className="text-[10.5px] text-slate-400">
                    {newLocName.length}/80
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={80}
                  disabled={isSavingLocation}
                  value={newLocName}
                  onChange={(e) => {
                    setLocationUnsavedWarning(false);
                    setNewLocName(e.target.value);
                  }}
                  placeholder="e.g., Science Annex"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[#162338]">
                    Coverage Subtitle *
                  </label>
                  <span className="text-[10.5px] text-slate-400">
                    {newLocSubtitle.length}/120
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={120}
                  disabled={isSavingLocation}
                  value={newLocSubtitle}
                  onChange={(e) => {
                    setLocationUnsavedWarning(false);
                    setNewLocSubtitle(e.target.value);
                  }}
                  placeholder="e.g., Research Labs & Seminar Rooms"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[#162338]">
                    Coverage Notes (Markdown)
                  </label>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-[10.5px] ${
                        newLocNotes.length >= 900
                          ? "text-amber-700 font-semibold"
                          : "text-slate-400"
                      }`}
                    >
                      {newLocNotes.length}/1000
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLocationNotesPreview((prev) => !prev)
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[#162338] transition-colors cursor-pointer"
                    >
                      {locationNotesPreview ? "Edit Markdown" : "Preview"}
                    </button>
                  </div>
                </div>
                {locationNotesPreview ? (
                  <div className="min-h-[92px] max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                    {newLocNotes.trim() ? (
                      <MarkdownRenderer content={newLocNotes} />
                    ) : (
                      <p className="text-slate-400 italic">
                        Nothing to preview yet.
                      </p>
                    )}
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    maxLength={1000}
                    disabled={isSavingLocation}
                    value={newLocNotes}
                    onChange={(e) => {
                      setLocationUnsavedWarning(false);
                      setNewLocNotes(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        handleAddLocation(e);
                      }
                    }}
                    placeholder="Describe floors, special safety requirements, or assigned staff..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:border-[#162338] focus:outline-none"
                  />
                )}
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-slate-400">
                  Press Esc to close · Enter to submit
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSavingLocation}
                    onClick={requestCloseAddLocation}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingLocation}
                    className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  >
                    {isSavingLocation ? "Saving..." : "Add location"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 5: ACTIVITY LOG PREVIEW MODAL ==================== */}
      {viewingLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setViewingLog(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div>
                <span className="inline-block rounded-md bg-[#eaf0f6] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[#162338]">
                  {viewingLog.category}
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-[#162338]">
                  {viewingLog.title}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {viewingLog.actor} · {viewingLog.dateTime}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingLog(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-5 space-y-4">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <MarkdownRenderer content={viewingLog.detailsMarkdown} />
              </div>
              {viewingLog.idempotencyKey && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Idempotency Key</span>
                  <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-[#162338]">
                    {viewingLog.idempotencyKey}
                  </code>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewingLog(null)}
                className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 6: REPAIR REQUEST DETAIL MODAL ==================== */}
      {viewingRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setViewingRequest(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div>
                <span className="font-mono text-xs font-bold text-[#e5a93c]">
                  {viewingRequest.id}
                </span>
                <h3 className="mt-1 text-lg font-bold text-[#162338]">
                  {viewingRequest.title}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {viewingRequest.location} · Reported by{" "}
                  {viewingRequest.reporter}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRequest(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-5 space-y-4">
              {(() => {
                const modalPreviewUrl = getAttachmentPreviewUrl(
                  viewingRequest.attachment,
                  viewingRequest.attachmentUrl
                );
                if (!modalPreviewUrl) return null;
                return (
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                        Uploaded Photo from Reporter
                      </p>
                      <span className="text-[11px] font-medium text-slate-500 truncate max-w-[200px]">
                        {viewingRequest.attachment || "Uploaded photo"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          url: modalPreviewUrl,
                          name:
                            viewingRequest.attachment || viewingRequest.title,
                        })
                      }
                      className="group relative block w-full overflow-hidden rounded-lg border border-slate-200 bg-white cursor-zoom-in"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={modalPreviewUrl}
                        alt={viewingRequest.attachment || viewingRequest.title}
                        className="max-h-52 w-full object-contain bg-slate-50 transition-transform duration-200 group-hover:scale-[1.01]"
                      />
                    </button>
                  </div>
                );
              })()}

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Issue Description (Markdown)
                </p>
                <MarkdownRenderer
                  content={viewingRequest.descriptionMarkdown}
                />
              </div>

              {viewingRequest.rejectionReason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-800">
                  <p className="font-bold uppercase tracking-wider text-[10.5px] text-rose-600 mb-1">
                    Rejection Explanation
                  </p>
                  <p>{viewingRequest.rejectionReason}</p>
                </div>
              )}

              {viewingRequest.completionReport && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-[#162338]">
                      Submitted Completion Report (
                      {viewingRequest.completionReport.submittedBy})
                    </p>
                    <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                      {viewingRequest.completionReport.reviewStatus}
                    </span>
                  </div>
                  <p>
                    <span className="font-semibold">Work Performed:</span>{" "}
                    {viewingRequest.completionReport.workPerformed}
                  </p>
                  <p>{viewingRequest.completionReport.completionDescription}</p>
                  {viewingRequest.completionReport.afterPhotos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {viewingRequest.completionReport.afterPhotos.map(
                        (photo, idx) => (
                          <button
                            key={`${photo.name}-${idx}`}
                            type="button"
                            onClick={() =>
                              setLightboxImage({
                                url: photo.url,
                                name: photo.name,
                              })
                            }
                            className="overflow-hidden rounded-lg border border-slate-200 bg-white cursor-zoom-in"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={photo.url}
                              alt={photo.name}
                              className="h-16 w-full object-cover"
                            />
                          </button>
                        )
                      )}
                    </div>
                  )}
                  {viewingRequest.completionReport.reviewStatus ===
                    "Pending Review" && (
                    <div className="pt-2 border-t border-emerald-200/70 space-y-2">
                      <input
                        type="text"
                        value={completionRejectReason}
                        onChange={(e) =>
                          setCompletionRejectReason(e.target.value)
                        }
                        placeholder="If rejecting, enter reason for further work..."
                        className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleReviewCompletionReport(
                              viewingRequest,
                              "Approved"
                            )
                          }
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          Verify &amp; Mark Completed
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleReviewCompletionReport(
                              viewingRequest,
                              "Rejected"
                            )
                          }
                          className="rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          Return for Further Work
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#162338] mb-1.5">
                    Assigned Staff
                  </label>
                  <CustomDropdown
                    compact
                    value={viewingRequest.assignedStaff}
                    onChange={(st) =>
                      handleUpdateRepairRequest(viewingRequest.id, {
                        assignedStaff: st,
                      })
                    }
                    options={["Unassigned", ...staffList.map((s) => s.name)]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#162338] mb-1.5">
                    Repair Status
                  </label>
                  <CustomDropdown
                    compact
                    value={viewingRequest.status}
                    onChange={(st) => {
                      if (st === "Rejected") {
                        setRejectingRequest(viewingRequest);
                        setRejectionReasonDraft(
                          viewingRequest.rejectionReason || ""
                        );
                        setRejectionError(null);
                        return;
                      }
                      handleUpdateRepairRequest(viewingRequest.id, {
                        status: st as AdminRepairRequest["status"],
                      });
                    }}
                    options={[...ALL_REPAIR_STATUSES]}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-2">
                {viewingRequest.status === "Pending" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleApproveRequest(viewingRequest)}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingRequest(viewingRequest);
                        setRejectionReasonDraft("");
                        setRejectionError(null);
                      }}
                      className="rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Reject
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setEditingRequest(viewingRequest)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#162338] hover:bg-slate-50 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleArchiveRequest(viewingRequest)}
                  className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                >
                  {viewingRequest.archived ? "Restore" : "Archive"}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveRepairRequest(viewingRequest.id)}
                  className="text-xs font-semibold text-[#c94a4a] hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
              <button
                type="button"
                onClick={() => setViewingRequest(null)}
                className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden file input for Admin Profile Photo Upload */}
      <input
        ref={adminAvatarInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") {
              const dataUrl = reader.result;
              setAdminProfile((prev) => {
                const updated = { ...prev, avatarUrl: dataUrl };
                try {
                  localStorage.setItem(
                    ADMIN_STORAGE_KEYS.PROFILE,
                    JSON.stringify(updated)
                  );
                } catch {
                  // Ignore
                }
                return updated;
              });
              showToast("Profile Picture Updated", `Uploaded ${file.name}`);
            }
          };
          reader.readAsDataURL(file);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* ==================== MODAL 7: ADMIN PROFILE / EDIT / CHANGE PASSWORD (from Top-Right Dropdown) ==================== */}
      {adminProfileModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setAdminProfileModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {adminProfileModal === "view" && (
              <>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <h3 className="text-lg font-bold text-[#162338]">
                    Administrator Profile
                  </h3>
                  <button
                    type="button"
                    onClick={() => setAdminProfileModal(null)}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="py-5 space-y-4">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => adminAvatarInputRef.current?.click()}
                      title="Click to upload profile picture"
                      className="group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e5a93c] text-base font-bold text-[#162338] cursor-pointer"
                    >
                      {adminProfile.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={adminProfile.avatarUrl}
                          alt={adminProfile.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        adminProfile.initials
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-slate-950/55 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                        Upload
                      </span>
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-bold text-[#162338] truncate">
                        {adminProfile.name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {adminProfile.email}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => adminAvatarInputRef.current?.click()}
                          className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[#162338] transition-colors cursor-pointer"
                        >
                          {adminProfile.avatarUrl
                            ? "Change Photo"
                            : "Upload Photo"}
                        </button>
                        {adminProfile.avatarUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setAdminProfile((prev) => {
                                const updated = {
                                  ...prev,
                                  avatarUrl: undefined,
                                };
                                try {
                                  localStorage.setItem(
                                    ADMIN_STORAGE_KEYS.PROFILE,
                                    JSON.stringify(updated)
                                  );
                                } catch {
                                  // Ignore
                                }
                                return updated;
                              });
                              showToast("Profile Picture Removed");
                            }}
                            className="rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-2 py-1 text-[11px] font-semibold text-red-700 transition-colors cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4 text-xs space-y-2 text-slate-600">
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-400">
                        DEPARTMENT
                      </span>
                      <span className="font-medium text-slate-800">
                        {adminProfile.department}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-400">
                        ACCESS LEVEL
                      </span>
                      <span className="font-medium text-slate-800">
                        Full System Administrator
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAdminProfileModal(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminDraftName(adminProfile.name);
                      setAdminDraftEmail(adminProfile.email);
                      setAdminProfileModal("edit");
                    }}
                    className="rounded-xl bg-[#162338] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Edit Profile
                  </button>
                </div>
              </>
            )}

            {adminProfileModal === "edit" && (
              <>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <h3 className="text-lg font-bold text-[#162338]">
                    Edit Administrator Profile
                  </h3>
                  <button
                    type="button"
                    onClick={() => setAdminProfileModal(null)}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = adminDraftName.trim() || "Maria Lopez";
                    const initials = trimmed
                      .split(/\s+/)
                      .map((w) => w[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();
                    const nextProfile = {
                      ...adminProfile,
                      name: trimmed,
                      email: adminDraftEmail.trim() || adminProfile.email,
                      initials: initials || "ML",
                    };
                    setAdminProfile(nextProfile);
                    try {
                      localStorage.setItem(
                        ADMIN_STORAGE_KEYS.PROFILE,
                        JSON.stringify(nextProfile)
                      );
                    } catch {
                      // Ignore
                    }
                    setAdminProfileModal(null);
                    showToast("Administrator Profile Updated", trimmed);
                  }}
                  className="mt-5 space-y-4"
                >
                  <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e5a93c] text-sm font-bold text-[#162338]">
                      {adminProfile.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={adminProfile.avatarUrl}
                          alt={adminProfile.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        adminProfile.initials
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-[#162338]">
                        Profile Picture
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => adminAvatarInputRef.current?.click()}
                          className="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[#162338] transition-colors cursor-pointer"
                        >
                          {adminProfile.avatarUrl
                            ? "Change Photo"
                            : "Upload Photo"}
                        </button>
                        {adminProfile.avatarUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setAdminProfile((prev) => {
                                const updated = {
                                  ...prev,
                                  avatarUrl: undefined,
                                };
                                try {
                                  localStorage.setItem(
                                    ADMIN_STORAGE_KEYS.PROFILE,
                                    JSON.stringify(updated)
                                  );
                                } catch {
                                  // Ignore
                                }
                                return updated;
                              });
                              showToast("Profile Picture Removed");
                            }}
                            className="rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-2 py-1 text-[11px] font-semibold text-red-700 transition-colors cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#162338] mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={adminDraftName}
                      onChange={(e) => setAdminDraftName(e.target.value)}
                      className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#162338] mb-1.5">
                      Administrator Email
                    </label>
                    <input
                      type="email"
                      required
                      value={adminDraftEmail}
                      onChange={(e) => setAdminDraftEmail(e.target.value)}
                      className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                    />
                  </div>
                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAdminProfileModal(null)}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl bg-[#162338] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      Save changes
                    </button>
                  </div>
                </form>
              </>
            )}

            {adminProfileModal === "password" && (
              <>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <h3 className="text-lg font-bold text-[#162338]">
                    Change Administrator Password
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminPasswordError(null);
                      setAdminProfileModal(null);
                    }}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <form
                  onSubmit={(e) => handleAdminPasswordSubmit(e, true)}
                  className="mt-5 space-y-4"
                >
                  {adminPasswordError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-xs font-medium text-red-700"
                    >
                      {adminPasswordError}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-[#162338]">
                        Current Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowAdminPasswords((prev) => !prev)}
                        className="text-[11px] font-semibold text-slate-500 hover:text-[#162338] cursor-pointer"
                      >
                        {showAdminPasswords ? "Hide" : "Show"}
                      </button>
                    </div>
                    <input
                      type={showAdminPasswords ? "text" : "password"}
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#162338] mb-1.5">
                      New Password
                    </label>
                    <input
                      type={showAdminPasswords ? "text" : "password"}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#162338] mb-1.5">
                      Confirm New Password
                    </label>
                    <input
                      type={showAdminPasswords ? "text" : "password"}
                      required
                      minLength={6}
                      value={confirmAdminPassword}
                      onChange={(e) => setConfirmAdminPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                    />
                  </div>
                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminPasswordError(null);
                        setAdminProfileModal(null);
                      }}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isUpdatingAdminPassword}
                      className="rounded-xl bg-[#162338] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                    >
                      {isUpdatingAdminPassword
                        ? "Updating..."
                        : "Update password"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL 8: ADD MAINTENANCE STAFF ==================== */}
      {addingStaffModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setAddingStaffModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#162338]">
                Add Maintenance Staff
              </h3>
              <button
                type="button"
                onClick={() => setAddingStaffModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAddStaff} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#162338] mb-1.5">
                    University ID
                  </label>
                  <input
                    type="text"
                    required
                    value={newStaffUniversityId}
                    onChange={(e) => setNewStaffUniversityId(e.target.value)}
                    placeholder="e.g., JDJS-STF-1005"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#162338] mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    required
                    value={newStaffDepartment}
                    onChange={(e) => setNewStaffDepartment(e.target.value)}
                    placeholder="Facilities & Engineering"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  Technician Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="e.g., Marco Rivera"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#162338] mb-1.5">
                    Staff Email
                  </label>
                  <input
                    type="email"
                    required
                    value={newStaffEmail}
                    onChange={(e) => setNewStaffEmail(e.target.value)}
                    placeholder="e.g., marco.rivera@jdjs.edu"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#162338] mb-1.5">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    value={newStaffPhone}
                    onChange={(e) => setNewStaffPhone(e.target.value)}
                    placeholder="+63 (02) 8555-0188"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  Specialty
                </label>
                <CustomDropdown
                  compact
                  value={newStaffSpecialty}
                  onChange={setNewStaffSpecialty}
                  options={STAFF_SPECIALTIES}
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddingStaffModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#162338] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Add staff member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 9: REJECT REQUEST (REQUIRED EXPLANATION) ==================== */}
      {rejectingRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setRejectingRequest(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[#162338]">
              Reject Repair Request
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Provide a required explanation for rejecting{" "}
              <span className="font-mono font-semibold text-[#162338]">
                {rejectingRequest.id}
              </span>
              .
            </p>
            <form
              onSubmit={handleConfirmRejectRequest}
              className="mt-4 space-y-4"
            >
              {rejectionError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {rejectionError}
                </p>
              )}
              <textarea
                rows={4}
                required
                value={rejectionReasonDraft}
                onChange={(e) => setRejectionReasonDraft(e.target.value)}
                placeholder="Explain why this repair request is being rejected..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:border-[#162338] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectingRequest(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 10: EDIT REPAIR REQUEST ==================== */}
      {editingRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setEditingRequest(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[#162338]">
              Edit Repair Request ({editingRequest.id})
            </h3>
            <form onSubmit={handleSaveEditedRequest} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={editingRequest.title}
                  onChange={(e) =>
                    setEditingRequest({
                      ...editingRequest,
                      title: e.target.value,
                    })
                  }
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-800"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#162338] mb-1">
                    Building / Location
                  </label>
                  <input
                    type="text"
                    required
                    value={editingRequest.location}
                    onChange={(e) =>
                      setEditingRequest({
                        ...editingRequest,
                        location: e.target.value,
                      })
                    }
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#162338] mb-1">
                    Target Completion Date
                  </label>
                  <input
                    type="date"
                    value={editingRequest.targetCompletionDate || ""}
                    onChange={(e) =>
                      setEditingRequest({
                        ...editingRequest,
                        targetCompletionDate: e.target.value,
                      })
                    }
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1">
                  Description (Markdown)
                </label>
                <textarea
                  rows={4}
                  value={editingRequest.descriptionMarkdown}
                  onChange={(e) =>
                    setEditingRequest({
                      ...editingRequest,
                      descriptionMarkdown: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRequest(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Save Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 11: ASSIGN / REASSIGN TASK ==================== */}
      {assigningRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setAssigningRequest(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[#162338]">
              Assign Maintenance Personnel
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {assigningRequest.id} · {assigningRequest.title}
            </p>
            <form
              onSubmit={handleConfirmTaskAssignment}
              className="mt-4 space-y-4"
            >
              {assignError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {assignError}
                </p>
              )}
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  Select Maintenance Personnel
                </label>
                <CustomDropdown
                  compact
                  value={assignStaffDraft}
                  onChange={setAssignStaffDraft}
                  options={staffList
                    .filter((s) => s.accountStatus === "Active")
                    .map((s) => s.name)}
                />
                {assignStaffDraft &&
                  (staffWorkloadMap.get(assignStaffDraft) ?? 0) >=
                    Math.max(1, Number(maxWorkloadThreshold) || 3) && (
                    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                      Workload Warning: {assignStaffDraft} already has{" "}
                      {staffWorkloadMap.get(assignStaffDraft) ?? 0} active
                      assignments.
                    </p>
                  )}
              </div>
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1.5">
                  Target Completion Date
                </label>
                <input
                  type="date"
                  required
                  value={assignTargetDateDraft}
                  onChange={(e) => setAssignTargetDateDraft(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssigningRequest(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 12: STAFF PROFILE MODAL ==================== */}
      {viewingStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setViewingStaff(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <p className="font-mono text-xs font-bold text-[#c89d3c]">
                  {viewingStaff.universityId}
                </p>
                <h3 className="text-xl font-bold text-[#162338]">
                  {viewingStaff.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {viewingStaff.department} · {viewingStaff.specialty}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingStaff(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs">
              <div>
                <p className="text-[10.5px] font-bold uppercase text-slate-400">
                  Contact Email
                </p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {viewingStaff.email}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] font-bold uppercase text-slate-400">
                  Contact Number
                </p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {viewingStaff.phone}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] font-bold uppercase text-slate-400">
                  Account Status
                </p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {viewingStaff.accountStatus}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] font-bold uppercase text-slate-400">
                  Completed Tasks
                </p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {viewingStaff.completedRepairs} repairs
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs font-bold text-[#162338] mb-2">
                Assigned Repair Requests
              </p>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {repairRequests.filter(
                  (r) => !r.archived && r.assignedStaff === viewingStaff.name
                ).length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No active tasks assigned.
                  </p>
                ) : (
                  repairRequests
                    .filter(
                      (r) =>
                        !r.archived && r.assignedStaff === viewingStaff.name
                    )
                    .map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#162338]">
                            {r.title}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {r.id} · {r.location}
                          </p>
                        </div>
                        <RepairStatusPill status={r.status} />
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 13: EDIT STAFF MODAL ==================== */}
      {editingStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs"
          onClick={() => setEditingStaff(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[#162338]">
              Edit Maintenance Staff
            </h3>
            <form onSubmit={handleSaveEditedStaff} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1">
                  University ID
                </label>
                <input
                  type="text"
                  required
                  value={editingStaff.universityId}
                  onChange={(e) =>
                    setEditingStaff({
                      ...editingStaff,
                      universityId: e.target.value,
                    })
                  }
                  className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editingStaff.name}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, name: e.target.value })
                  }
                  className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1">
                  Department
                </label>
                <input
                  type="text"
                  required
                  value={editingStaff.department}
                  onChange={(e) =>
                    setEditingStaff({
                      ...editingStaff,
                      department: e.target.value,
                    })
                  }
                  className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1">
                  Contact Phone
                </label>
                <input
                  type="text"
                  value={editingStaff.phone}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, phone: e.target.value })
                  }
                  className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#162338] mb-1">
                  Availability Status
                </label>
                <CustomDropdown
                  compact
                  value={editingStaff.status}
                  onChange={(v) =>
                    setEditingStaff({
                      ...editingStaff,
                      status: v as MaintenanceStaffMember["status"],
                    })
                  }
                  options={["Available", "On Assignment", "Off Duty"]}
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#162338] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Save Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== FULL-SIZE IMAGE LIGHTBOX ==================== */}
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

      {/* ==================== FLOATING TOAST ==================== */}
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
