import type { CrewCompletionReport } from "./crew";

export type AdminNavSection =
  | "dashboard"
  | "reports"
  | "maintenance-staff"
  | "task-assignments"
  | "locations"
  | "notifications"
  | "analytics"
  | "activity-logs"
  | "profile"
  | "settings";

export type AccountStatus = "Active" | "Disabled";

export type AdminRepairStatus =
  | "Pending"
  | "Approved"
  | "Assigned"
  | "In Progress"
  | "On Hold"
  | "Completed"
  | "Rejected";

export interface StudentUser {
  id: string;
  initials: string;
  name: string;
  email: string;
  status: AccountStatus;
  registrationDate: string;
  reportsSubmitted: number;
  lastActivity: string;
  department: string;
  submittedRequests: {
    id: string;
    title: string;
    location: string;
    status: "Pending" | "In Progress" | "Completed";
    date: string;
  }[];
}

export interface CampusLocationCard {
  id: string;
  name: string;
  subtitle: string;
  status: AccountStatus;
  associatedReports: number;
  floors: string;
  notesMarkdown: string;
}

export interface MaintenanceStaffMember {
  id: string;
  universityId?: string;
  initials: string;
  name: string;
  email: string;
  phone?: string;
  department?: string;
  specialty: string;
  status: "Available" | "On Assignment" | "Off Duty";
  accountStatus?: "Active" | "Deactivated";
  activeAssignments: number;
  completedRepairs: number;
}

export type ActivityCategory =
  | "Submitted"
  | "Assignment"
  | "Status update"
  | "Completed"
  | "System"
  | "Account";

export interface ActivityLogEntry {
  id: string;
  title: string;
  category: ActivityCategory;
  actor: string;
  userId?: string;
  userName?: string;
  relatedRequestId?: string;
  dateTime: string;
  detailsMarkdown: string;
  idempotencyKey?: string;
}

export interface AdminRepairRequest {
  id: string;
  title: string;
  location: string;
  reporter: string;
  reporterEmail: string;
  assignedStaff: string;
  status: AdminRepairStatus;
  priority: "Low" | "Medium" | "High" | "Urgent";
  category?: string;
  submittedAt: string;
  submittedDateIso?: string;
  targetCompletionDate?: string;
  completedAtIso?: string;
  rejectionReason?: string;
  archived?: boolean;
  attachment?: string;
  attachmentUrl?: string;
  descriptionMarkdown: string;
  completionReport?: CrewCompletionReport;
}

export interface AdminNotification {
  id: string;
  requestId: string;
  title: string;
  message: string;
  type:
    | "submitted"
    | "approved"
    | "rejected"
    | "assigned"
    | "status"
    | "overdue"
    | "completed";
  timestamp: string;
  read: boolean;
}

export interface AdminAccountRecord {
  id: string;
  universityId: string;
  name: string;
  email: string;
  role: "Super Admin" | "Operations Admin" | "Review Moderator";
  status: "Active" | "Deactivated";
  permissions: string[];
}

export const INITIAL_STUDENTS: StudentUser[] = [
  {
    id: "USR-001",
    initials: "AC",
    name: "Angela Cruz",
    email: "angela.cruz@students.edu",
    status: "Active",
    registrationDate: "Jan 12, 2025",
    reportsSubmitted: 4,
    lastActivity: "2 hours ago",
    department: "College of Computing & Information Sciences",
    submittedRequests: [
      {
        id: "SR-1048",
        title: "Projector HDMI port loose in Lecture Room 204",
        location: "Main Building",
        status: "Pending",
        date: "Today, 10:42 AM",
      },
      {
        id: "SR-1039",
        title: "Air conditioning unit rattling noise",
        location: "Main Building",
        status: "In Progress",
        date: "May 19, 2025",
      },
    ],
  },
  {
    id: "USR-002",
    initials: "MV",
    name: "Mark Villanueva",
    email: "mark.v@students.edu",
    status: "Active",
    registrationDate: "Jan 18, 2025",
    reportsSubmitted: 2,
    lastActivity: "Today, 9:14 AM",
    department: "College of Engineering & Architecture",
    submittedRequests: [],
  },
  {
    id: "USR-003",
    initials: "SM",
    name: "Sofia Mendoza",
    email: "sofia.m@students.edu",
    status: "Active",
    registrationDate: "Feb 03, 2025",
    reportsSubmitted: 6,
    lastActivity: "Yesterday",
    department: "College of Arts & Sciences",
    submittedRequests: [
      {
        id: "SR-1047",
        title: "Fume hood exhaust fan vibration",
        location: "Science Building",
        status: "In Progress",
        date: "Today, 9:26 AM",
      },
    ],
  },
  {
    id: "USR-004",
    initials: "PG",
    name: "Paolo Garcia",
    email: "paolo.g@students.edu",
    status: "Disabled",
    registrationDate: "Feb 11, 2025",
    reportsSubmitted: 1,
    lastActivity: "May 18, 2025",
    department: "College of Business & Accountancy",
    submittedRequests: [],
  },
  {
    id: "USR-005",
    initials: "LR",
    name: "Leah Ramos",
    email: "leah.ramos@students.edu",
    status: "Active",
    registrationDate: "Mar 06, 2025",
    reportsSubmitted: 3,
    lastActivity: "May 22, 2025",
    department: "University Library & Learning Commons",
    submittedRequests: [
      {
        id: "SR-1044",
        title: "Reading desk lamp flicker on 2nd floor",
        location: "Library",
        status: "Completed",
        date: "May 22, 4:51 PM",
      },
    ],
  },
];

export const INITIAL_LOCATIONS: CampusLocationCard[] = [
  {
    id: "LOC-001",
    name: "Main Building",
    subtitle: "Classrooms & Faculty Offices",
    status: "Active",
    associatedReports: 64,
    floors: "4 Floors (Rooms 101–415)",
    notesMarkdown:
      "Primary academic building housing lecture rooms, administrative offices, and computer labs.\n\n- **Coverage:** Full HVAC, electrical, and AV support\n- **Lead Technician:** `Pedro Reyes`",
  },
  {
    id: "LOC-002",
    name: "Science Building",
    subtitle: "Laboratories & Classrooms",
    status: "Active",
    associatedReports: 43,
    floors: "3 Floors (Labs A–F)",
    notesMarkdown:
      "Specialized chemistry, physics, and biology laboratories.\n\n- **Safety Priority:** Eyewash stations, fume hoods, and emergency shutoffs inspected weekly",
  },
  {
    id: "LOC-003",
    name: "Library",
    subtitle: "Reading Areas & Archives",
    status: "Active",
    associatedReports: 28,
    floors: "3 Floors & Study Commons",
    notesMarkdown:
      "Quiet study zones, digital research terminals, and archive storage.\n\n- **Recent focus:** Ceiling waterproofing and study desk power outlets",
  },
  {
    id: "LOC-004",
    name: "Gymnasium",
    subtitle: "Court & Equipment Rooms",
    status: "Active",
    associatedReports: 22,
    floors: "Main Arena & Locker Rooms",
    notesMarkdown:
      "Indoor sports complex, bleachers, scoreboard electronics, and shower plumbing.",
  },
  {
    id: "LOC-005",
    name: "Cafeteria",
    subtitle: "Dining Hall & Kitchen",
    status: "Active",
    associatedReports: 36,
    floors: "Ground Floor & Terrace",
    notesMarkdown:
      "Main student dining area, commercial kitchen refrigeration, and seating fixtures.",
  },
  {
    id: "LOC-006",
    name: "Old Annex",
    subtitle: "Rooms 1–12",
    status: "Disabled",
    associatedReports: 18,
    floors: "2 Floors (Under Renovation)",
    notesMarkdown:
      "> Temporarily closed for structural retrofitting during Academic Year 2026–2027.",
  },
];

export const STAFF_SPECIALTIES = [
  "HVAC & Climate",
  "Plumbing & Structural",
  "Electrical",
  "IT & AV Equipment",
  "Furniture & Fixtures",
  "Safety & Lighting",
  "General Maintenance",
];

export const INITIAL_STAFF: MaintenanceStaffMember[] = [
  // 1. HVAC & Climate (3 staff)
  {
    id: "STF-001",
    initials: "PR",
    name: "Pedro Reyes",
    email: "pedro.reyes@jdjs.edu",
    specialty: "HVAC & Climate",
    status: "On Assignment",
    activeAssignments: 3,
    completedRepairs: 48,
  },
  {
    id: "STF-002",
    initials: "LM",
    name: "Luis Morales",
    email: "luis.morales@jdjs.edu",
    specialty: "HVAC & Climate",
    status: "Available",
    activeAssignments: 1,
    completedRepairs: 34,
  },
  {
    id: "STF-003",
    initials: "AV",
    name: "Arturo Velasco",
    email: "arturo.velasco@jdjs.edu",
    specialty: "HVAC & Climate",
    status: "Available",
    activeAssignments: 0,
    completedRepairs: 29,
  },

  // 2. Plumbing & Structural (3 staff)
  {
    id: "STF-004",
    initials: "RD",
    name: "Ramon Diaz",
    email: "ramon.diaz@jdjs.edu",
    specialty: "Plumbing & Structural",
    status: "On Assignment",
    activeAssignments: 2,
    completedRepairs: 39,
  },
  {
    id: "STF-005",
    initials: "NB",
    name: "Nestor Bautista",
    email: "nestor.bautista@jdjs.edu",
    specialty: "Plumbing & Structural",
    status: "Available",
    activeAssignments: 1,
    completedRepairs: 41,
  },
  {
    id: "STF-006",
    initials: "GC",
    name: "Gabriel Castillo",
    email: "gabriel.castillo@jdjs.edu",
    specialty: "Plumbing & Structural",
    status: "Off Duty",
    activeAssignments: 0,
    completedRepairs: 27,
  },

  // 3. Electrical (3 staff)
  {
    id: "STF-007",
    initials: "CT",
    name: "Carlos Tan",
    email: "carlos.tan@jdjs.edu",
    specialty: "Electrical",
    status: "Available",
    activeAssignments: 1,
    completedRepairs: 62,
  },
  {
    id: "STF-008",
    initials: "DS",
    name: "Daniel Soriano",
    email: "daniel.soriano@jdjs.edu",
    specialty: "Electrical",
    status: "On Assignment",
    activeAssignments: 2,
    completedRepairs: 45,
  },
  {
    id: "STF-009",
    initials: "MF",
    name: "Mateo Flores",
    email: "mateo.flores@jdjs.edu",
    specialty: "Electrical",
    status: "Available",
    activeAssignments: 0,
    completedRepairs: 38,
  },

  // 4. IT & AV Equipment (3 staff)
  {
    id: "STF-010",
    initials: "ES",
    name: "Elena Santos",
    email: "elena.santos@jdjs.edu",
    specialty: "IT & AV Equipment",
    status: "Available",
    activeAssignments: 1,
    completedRepairs: 54,
  },
  {
    id: "STF-011",
    initials: "KL",
    name: "Kevin Lim",
    email: "kevin.lim@jdjs.edu",
    specialty: "IT & AV Equipment",
    status: "On Assignment",
    activeAssignments: 2,
    completedRepairs: 33,
  },
  {
    id: "STF-012",
    initials: "HC",
    name: "Hannah Chua",
    email: "hannah.chua@jdjs.edu",
    specialty: "IT & AV Equipment",
    status: "Available",
    activeAssignments: 1,
    completedRepairs: 42,
  },

  // 5. Furniture & Fixtures (3 staff)
  {
    id: "STF-013",
    initials: "RO",
    name: "Ricardo Ocampo",
    email: "ricardo.ocampo@jdjs.edu",
    specialty: "Furniture & Fixtures",
    status: "Available",
    activeAssignments: 1,
    completedRepairs: 36,
  },
  {
    id: "STF-014",
    initials: "VP",
    name: "Victor Perez",
    email: "victor.perez@jdjs.edu",
    specialty: "Furniture & Fixtures",
    status: "On Assignment",
    activeAssignments: 2,
    completedRepairs: 31,
  },
  {
    id: "STF-015",
    initials: "JA",
    name: "Joel Aquino",
    email: "joel.aquino@jdjs.edu",
    specialty: "Furniture & Fixtures",
    status: "Available",
    activeAssignments: 0,
    completedRepairs: 25,
  },

  // 6. Safety & Lighting (3 staff)
  {
    id: "STF-016",
    initials: "MN",
    name: "Marco Navarro",
    email: "marco.navarro@jdjs.edu",
    specialty: "Safety & Lighting",
    status: "Available",
    activeAssignments: 1,
    completedRepairs: 49,
  },
  {
    id: "STF-017",
    initials: "BG",
    name: "Bianca Gomez",
    email: "bianca.gomez@jdjs.edu",
    specialty: "Safety & Lighting",
    status: "On Assignment",
    activeAssignments: 2,
    completedRepairs: 37,
  },
  {
    id: "STF-018",
    initials: "AT",
    name: "Andres Tolentino",
    email: "andres.tolentino@jdjs.edu",
    specialty: "Safety & Lighting",
    status: "Off Duty",
    activeAssignments: 0,
    completedRepairs: 28,
  },

  // 7. General Maintenance (3 staff)
  {
    id: "STF-019",
    initials: "FD",
    name: "Fernando Dela Cruz",
    email: "fernando.delacruz@jdjs.edu",
    specialty: "General Maintenance",
    status: "Available",
    activeAssignments: 1,
    completedRepairs: 58,
  },
  {
    id: "STF-020",
    initials: "SR",
    name: "Samuel Rivera",
    email: "samuel.rivera@jdjs.edu",
    specialty: "General Maintenance",
    status: "On Assignment",
    activeAssignments: 3,
    completedRepairs: 44,
  },
  {
    id: "STF-021",
    initials: "EM",
    name: "Eduardo Mendoza",
    email: "eduardo.mendoza@jdjs.edu",
    specialty: "General Maintenance",
    status: "Available",
    activeAssignments: 0,
    completedRepairs: 35,
  },
];

export const INITIAL_ACTIVITY_LOGS: ActivityLogEntry[] = [
  {
    id: "LOG-001",
    title: "Report SR-1048 was submitted",
    category: "Submitted",
    actor: "Angela Cruz",
    dateTime: "Today, 10:42 AM",
    detailsMarkdown:
      "Student **Angela Cruz** submitted repair request `SR-1048` for **Main Building**.\n\n- **Issue:** Projector HDMI wall plate loose in Room 204\n- **Initial Status:** `Pending`",
  },
  {
    id: "LOG-002",
    title: "Report SR-1047 assigned to Pedro Reyes",
    category: "Assignment",
    actor: "Admin Maria Lopez",
    dateTime: "Today, 9:26 AM",
    detailsMarkdown:
      "Administrator **Maria Lopez** assigned technician **Pedro Reyes** to inspect `SR-1047` in **Science Building**.",
  },
  {
    id: "LOG-003",
    title: "Status changed to In Progress",
    category: "Status update",
    actor: "Admin Maria Lopez",
    dateTime: "Yesterday, 3:14 PM",
    detailsMarkdown:
      "Repair request `SR-1045` status transitioned from `Pending` to `In Progress` after parts arrival.",
  },
  {
    id: "LOG-004",
    title: "Report SR-1044 marked as Completed",
    category: "Completed",
    actor: "Admin Maria Lopez",
    dateTime: "May 22, 4:51 PM",
    detailsMarkdown:
      "Technician **Carlos Tan** completed electrical ballast replacement for `SR-1044` in **Library**.",
  },
  {
    id: "LOG-005",
    title: "New location added: Science Annex",
    category: "System",
    actor: "Admin Maria Lopez",
    dateTime: "May 22, 11:08 AM",
    detailsMarkdown:
      "Added campus location coverage for **Science Annex** rooms and laboratory wing.",
  },
  {
    id: "LOG-006",
    title: "User account enabled: Nico Lim",
    category: "Account",
    actor: "Admin Maria Lopez",
    dateTime: "May 21, 2:34 PM",
    detailsMarkdown:
      "Re-enabled student reporting privileges for **Nico Lim** (`nico.lim@students.edu`).",
  },
];

export const INITIAL_ADMIN_REQUESTS: AdminRepairRequest[] = [
  {
    id: "SR-1048",
    title: "Projector HDMI port loose in Lecture Room 204",
    location: "Main Building",
    reporter: "Angela Cruz",
    reporterEmail: "angela.cruz@students.edu",
    assignedStaff: "Unassigned",
    status: "Pending",
    priority: "Medium",
    category: "IT & AV Equipment",
    submittedAt: "Dec 11, 10:42 AM",
    submittedDateIso: "2026-12-11",
    targetCompletionDate: "2026-12-14",
    attachment: "projector-hdmi-room204.jpg",
    descriptionMarkdown:
      "The HDMI wall connector in `Room 204` disconnects whenever a laptop cable is moved.\n\n- **Impact:** Delays slide presentations during morning lectures\n- **Requested action:** Replace HDMI keystone jack",
  },
  {
    id: "SR-1047",
    title: "Fume hood exhaust fan vibration in Lab B",
    location: "Science Building",
    reporter: "Sofia Mendoza",
    reporterEmail: "sofia.m@students.edu",
    assignedStaff: "Pedro Reyes",
    status: "In Progress",
    priority: "High",
    category: "HVAC & Climate",
    submittedAt: "Dec 09, 9:26 AM",
    submittedDateIso: "2026-12-09",
    targetCompletionDate: "2026-12-10",
    attachment: "fume-hood-lab-b.jpg",
    descriptionMarkdown:
      "Loud mechanical vibration coming from **Fume Hood #2** in Chemistry Lab B.\n\n- **Assigned to:** `Pedro Reyes`\n- **Safety note:** Lab instructor cordoned off station #2 until fan bearing is replaced",
  },
  {
    id: "SR-1046",
    title: "Air conditioning compressor tripping in Room 302",
    location: "Main Building",
    reporter: "Mark Villanueva",
    reporterEmail: "mark.v@students.edu",
    assignedStaff: "Unassigned",
    status: "Approved",
    priority: "High",
    category: "HVAC & Climate",
    submittedAt: "Dec 10, 2:15 PM",
    submittedDateIso: "2026-12-10",
    targetCompletionDate: "2026-12-13",
    attachment: "ac-compressor-room302.jpg",
    descriptionMarkdown:
      "Split-type AC unit shuts off every 10 minutes with breaker trip.\n\n- **Approved for dispatch:** Ready for HVAC technician assignment",
  },
  {
    id: "SR-1045",
    title: "Locker room shower valve leak",
    location: "Gymnasium",
    reporter: "Nico Lim",
    reporterEmail: "nico.lim@students.edu",
    assignedStaff: "Ramon Diaz",
    status: "Assigned",
    priority: "Medium",
    category: "Plumbing & Structural",
    submittedAt: "Dec 08, 11:20 AM",
    submittedDateIso: "2026-12-08",
    targetCompletionDate: "2026-12-09",
    attachment: "gym-shower-valve.jpg",
    descriptionMarkdown:
      "Continuous hot-water drip on shower stall #4 in the men's locker room.",
  },
  {
    id: "SR-1044",
    title: "Reading desk lamp flicker on 2nd floor",
    location: "Library",
    reporter: "Leah Ramos",
    reporterEmail: "leah.ramos@students.edu",
    assignedStaff: "Carlos Tan",
    status: "Completed",
    priority: "Low",
    category: "Safety & Lighting",
    submittedAt: "Nov 22, 4:51 PM",
    submittedDateIso: "2026-11-22",
    targetCompletionDate: "2026-11-25",
    completedAtIso: "2026-11-24",
    attachment: "library-desk-lamp.jpg",
    descriptionMarkdown:
      "LED driver replaced on study carrel `L2-14` and tested under load.",
  },
  {
    id: "SR-1043",
    title: "Cafeteria grease trap cover loose",
    location: "Cafeteria",
    reporter: "Angela Cruz",
    reporterEmail: "angela.cruz@students.edu",
    assignedStaff: "Nestor Bautista",
    status: "On Hold",
    priority: "Medium",
    category: "Plumbing & Structural",
    submittedAt: "Nov 28, 1:10 PM",
    submittedDateIso: "2026-11-28",
    targetCompletionDate: "2026-12-15",
    attachment: "cafeteria-drain-cover.jpg",
    descriptionMarkdown:
      "Awaiting custom stainless steel gasket delivery from supplier.",
  },
  {
    id: "SR-1042",
    title: "Personal laptop charger missing in Study Commons",
    location: "Library",
    reporter: "Nico Lim",
    reporterEmail: "nico.lim@students.edu",
    assignedStaff: "Unassigned",
    status: "Rejected",
    priority: "Low",
    category: "General Maintenance",
    submittedAt: "Nov 18, 9:05 AM",
    submittedDateIso: "2026-11-18",
    rejectionReason:
      "Lost personal belongings should be reported to Campus Security Lost & Found rather than Facilities Repair.",
    attachment: "study-commons-desk.jpg",
    descriptionMarkdown:
      "Reported missing personal charger at table C-02; redirected to Campus Security.",
  },
];

export const INITIAL_ADMIN_NOTIFICATIONS: AdminNotification[] = [
  {
    id: "ANOTIF-001",
    requestId: "SR-1048",
    title: "New Repair Request Submitted",
    message:
      "Angela Cruz submitted SR-1048 (Projector HDMI port loose in Lecture Room 204).",
    type: "submitted",
    timestamp: "Today, 10:42 AM",
    read: false,
  },
  {
    id: "ANOTIF-002",
    requestId: "SR-1047",
    title: "Overdue Target Date Alert",
    message:
      "SR-1047 (Fume hood exhaust fan vibration in Lab B) passed its target completion date (2026-12-10).",
    type: "overdue",
    timestamp: "Today, 8:00 AM",
    read: false,
  },
  {
    id: "ANOTIF-003",
    requestId: "SR-1045",
    title: "Overdue Assignment Alert",
    message:
      "SR-1045 (Locker room shower valve leak) assigned to Ramon Diaz is overdue.",
    type: "overdue",
    timestamp: "Yesterday, 5:00 PM",
    read: false,
  },
  {
    id: "ANOTIF-004",
    requestId: "SR-1044",
    title: "Repair Marked Completed",
    message:
      "Carlos Tan completed SR-1044 (Reading desk lamp flicker on 2nd floor).",
    type: "completed",
    timestamp: "Nov 24, 4:51 PM",
    read: true,
  },
];

export const INITIAL_ADMIN_ACCOUNTS: AdminAccountRecord[] = [
  {
    id: "ADM-001",
    universityId: "JDJS-ADM-0001",
    name: "Maria Lopez",
    email: "maria.lopez@jdjs.edu",
    role: "Super Admin",
    status: "Active",
    permissions: [
      "Approve & Reject Requests",
      "Assign Maintenance Staff",
      "Manage Staff & Admin Accounts",
      "Configure System Settings",
      "View Analytics & Activity Logs",
    ],
  },
  {
    id: "ADM-002",
    universityId: "JDJS-ADM-0002",
    name: "Roberto Navarro",
    email: "roberto.navarro@jdjs.edu",
    role: "Operations Admin",
    status: "Active",
    permissions: [
      "Approve & Reject Requests",
      "Assign Maintenance Staff",
      "Manage Buildings & Facilities",
      "View Analytics & Activity Logs",
    ],
  },
];
