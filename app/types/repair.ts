export type ReportStatus =
  | "Pending"
  | "Approved"
  | "Assigned"
  | "In Progress"
  | "On Hold"
  | "Completed"
  | "Rejected";

export type ReportPriority = "Low" | "Medium" | "High" | "Urgent";

export type NavSection =
  | "dashboard"
  | "submit-report"
  | "my-reports"
  | "notifications"
  | "profile";

export interface ReportItem {
  id: string;
  title: string;
  location: string;
  submittedAt: string;
  description: string;
  attachment?: string;
  attachmentUrl?: string;
  status: ReportStatus;
  priority?: ReportPriority;
  category?: string;
  rejectionReason?: string;
  reporterName: string;
  reporterEmail: string;
}

export interface NotificationItem {
  id: string;
  reportId: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
}

export interface UserProfile {
  fullName: string;
  email: string;
  universityId: string;
  roleTitle: string;
  department: string;
  avatarUrl?: string;
  emailAlerts: boolean;
  smsAlerts: boolean;
  weeklyDigest: boolean;
}

export const CAMPUS_LOCATIONS: { group: string; items: string[] }[] = [
  {
    group: "Academic Buildings",
    items: [
      "Room 301, Building A",
      "Computer Lab 1, Building A",
      "Lecture Hall 102, Building A",
      "Science Lab 204, Building B",
      "Engineering Workshop, Building C",
    ],
  },
  {
    group: "Library & Study Spaces",
    items: [
      "Library — 2nd Floor",
      "Library — Ground Floor Commons",
      "Quiet Study Pod, 3rd Floor",
    ],
  },
  {
    group: "Student & Campus Facilities",
    items: [
      "Student Center — Main Cafeteria",
      "University Auditorium",
      "Gymnasium & Sports Complex",
      "Administration Building — 1st Floor",
      "Main Gate & Security Plaza",
    ],
  },
];

export const INITIAL_REPORTS: ReportItem[] = [
  {
    id: "REP-2026-001",
    title: "Broken air conditioning unit",
    location: "Room 301, Building A",
    submittedAt: "2026-09-20",
    description:
      "The unit is running but is not cooling the classroom properly.\n\n- **Observed issue:** Warm air blowing from main vent\n- **Impact:** Affects morning and afternoon lectures in `Room 301`\n- **Safety notes:** Thermostat display flickers intermittently",
    attachment: "ac-unit-room301.jpg",
    status: "In Progress",
    priority: "High",
    category: "HVAC & Climate",
    reporterName: "Sdhjsdv",
    reporterEmail: "sdhjsdv@gmail.com",
  },
  {
    id: "REP-2026-002",
    title: "Leaking ceiling",
    location: "Library — 2nd Floor",
    submittedAt: "2026-09-21",
    description:
      "Water is entering near the east reading area after heavy rain.\n\n- **Location detail:** Above study tables `E-04` to `E-06`\n- **Action taken:** Temporary bucket placed by library staff\n- **Urgency:** Needs ceiling tile inspection before books or power strips are affected",
    attachment: "library-ceiling-leak.jpg",
    status: "Pending",
    priority: "Urgent",
    category: "Plumbing & Structural",
    reporterName: "Sdhjsdv",
    reporterEmail: "sdhjsdv@gmail.com",
  },
  {
    id: "REP-2026-003",
    title: "Electrical outlets not working",
    location: "Computer Lab 1, Building A",
    submittedAt: "2026-09-22",
    description:
      "Outlets at workstations 5 through 12 have no power.\n\n- **Checked:** Circuit breaker in hallway panel tripped twice\n- **Resolution:** Facilities electrician replaced faulty GFCI module and verified load balance",
    attachment: "outlet-photo.jpg",
    status: "Completed",
    priority: "High",
    category: "Electrical",
    reporterName: "Sdhjsdv",
    reporterEmail: "sdhjsdv@gmail.com",
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "NOTIF-001",
    reportId: "REP-2026-001",
    title: "Broken air conditioning unit",
    message: "Your report is now being reviewed.",
    date: "2026-09-20",
    read: false,
  },
  {
    id: "NOTIF-002",
    reportId: "REP-2026-002",
    title: "Leaking ceiling",
    message: "Your report was submitted successfully.",
    date: "2026-09-21",
    read: false,
  },
  {
    id: "NOTIF-003",
    reportId: "REP-2026-003",
    title: "Electrical outlets not working",
    message: "Your report has been marked as completed.",
    date: "2026-09-22",
    read: true,
  },
];

export function getAttachmentPreviewUrl(
  attachmentName?: string,
  attachmentUrl?: string
): string | null {
  if (attachmentUrl) return attachmentUrl;
  if (!attachmentName) return null;

  // Fallback visual preview for legacy attachments where only the filename was stored
  const safeName = attachmentName.replace(/[<>&"']/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#162338"/>
        <stop offset="100%" stop-color="#243b5a"/>
      </linearGradient>
    </defs>
    <rect width="640" height="360" rx="16" fill="url(#bg)"/>
    <rect x="24" y="24" width="592" height="312" rx="12" fill="none" stroke="#d4a843" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 6"/>
    <circle cx="320" cy="135" r="38" fill="#1e314d" stroke="#d4a843" stroke-width="2"/>
    <path d="M306 145 l10-13 l8 10 l12-16 l12 19 Z" fill="#d4a843"/>
    <circle cx="312" cy="124" r="4" fill="#d4a843"/>
    <text x="320" y="210" text-anchor="middle" fill="#ffffff" font-family="system-ui, sans-serif" font-size="16" font-weight="700">${safeName}</text>
    <text x="320" y="236" text-anchor="middle" fill="#9fb3ce" font-family="system-ui, sans-serif" font-size="13">Attached Campus Report Photo · Click "Load Local File" below to bind original image</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Deterministic FNV-1a idempotency key generator for any client/server action.
 */
export function createIdempotencyKey(
  scope: string,
  payloadSignature: string,
  cycle: number = 1
): string {
  const raw = `${scope}|${payloadSignature.trim().toLowerCase()}|v:${cycle}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, "0");
  return `jdjs-${scope}-${hex}-c${cycle}`;
}
