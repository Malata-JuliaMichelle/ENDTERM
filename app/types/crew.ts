import { ReportStatus } from "./repair";

export type CrewNavSection =
  | "dashboard"
  | "assigned"
  | "progress"
  | "history"
  | "notifications"
  | "profile"
  | "settings";

export type CrewRequestStatus = ReportStatus;

export interface CrewTaskUpdate {
  id: string;
  timestamp: string;
  updatedBy: string;
  status: CrewRequestStatus;
  note: string;
}

export interface CrewCompletionPhoto {
  name: string;
  url: string;
}

export interface CrewCompletionReport {
  workPerformed: string;
  completionDescription: string;
  completionDate: string;
  afterPhotos: CrewCompletionPhoto[];
  additionalRemarks: string;
  materialsUsed?: string;
  equipmentUsed?: string;
  additionalAttachments?: string[];
  submittedAt: string;
  submittedBy: string;
  reviewStatus: "Pending Review" | "Approved" | "Rejected";
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface CrewRepairRequest {
  id: string;
  title: string;
  building: string;
  floor: string;
  roomNumber: string;
  location: string;
  specificLocationDetails?: string;
  submittedBy: string;
  requesterEmail?: string;
  dateSubmitted: string;
  status: CrewRequestStatus;
  assignedDate: string;
  assignedDateIso: string;
  expectedCompletionDate: string;
  assignedAdmin: string;
  assignedTo: string;
  assignedToId: string;
  acceptedByStaff?: boolean;
  adminInstructions?: string;
  onHoldReason?: string;
  priority: "Low" | "Medium" | "High" | "Urgent";
  category: string;
  attachment?: string;
  attachmentUrl?: string;
  additionalAttachments?: string[];
  descriptionMarkdown: string;
  technicianNotesMarkdown: string;
  updatesTimeline: CrewTaskUpdate[];
  completionReport?: CrewCompletionReport;
  cancelledAssignment?: boolean;
}

export interface CrewNotification {
  id: string;
  requestId: string;
  title: string;
  message: string;
  type:
    | "Assignment"
    | "Reassignment"
    | "Instruction"
    | "Deadline"
    | "Overdue"
    | "Completion Approved"
    | "Completion Rejected";
  time: string;
  read: boolean;
}

export interface CrewProfile {
  universityId: string;
  name: string;
  initials: string;
  role: string;
  department: string;
  accountStatus: "Active" | "Deactivated";
  email: string;
  specialty: string;
  shift: string;
  phone: string;
  avatarUrl?: string;
  emailAlerts: boolean;
  pushAlerts: boolean;
  overdueAlerts: boolean;
  assignmentAlerts: boolean;
}

export const INITIAL_CREW_PROFILE: CrewProfile = {
  universityId: "JDJS-STF-1001",
  name: "Juan Dela Cruz",
  initials: "JD",
  role: "Maintenance Staff",
  department: "Facilities & Engineering",
  accountStatus: "Active",
  email: "juan.delacruz@jdjs.edu",
  specialty: "HVAC & General Maintenance",
  shift: "Day Shift (7:00 AM – 4:00 PM)",
  phone: "+63 (02) 8555-0142",
  emailAlerts: true,
  pushAlerts: true,
  overdueAlerts: true,
  assignmentAlerts: true,
};

export const CREW_TODAY_ISO = "2026-12-11";

export const INITIAL_CREW_REQUESTS: CrewRepairRequest[] = [
  {
    id: "SR-1047",
    title: "Broken Air Conditioner",
    building: "Main Building",
    floor: "2nd Floor",
    roomNumber: "Room 201",
    location: "Main Building · 2nd Floor, Room 201",
    specificLocationDetails: "North wall split-type indoor unit near podium",
    submittedBy: "Maria Santos · Faculty",
    requesterEmail: "maria.santos@jdjs.edu",
    dateSubmitted: "2026-12-10",
    status: "Assigned",
    assignedDate: "Dec 11, 2026",
    assignedDateIso: "2026-12-11",
    expectedCompletionDate: "2026-12-12",
    assignedAdmin: "Maria Lopez",
    assignedTo: "Juan Dela Cruz",
    assignedToId: "JDJS-STF-1001",
    acceptedByStaff: false,
    adminInstructions:
      "Check outdoor condenser unit and error code E4 before the 1:00 PM lecture.",
    priority: "Urgent",
    category: "HVAC & Climate",
    attachment: "ac-unit-room201.jpg",
    descriptionMarkdown:
      "Split-type AC unit in `Room 201` is blowing warm air and displaying error code `E4`.\n\n- **Impact:** Afternoon lecture scheduled at 1:00 PM\n- **Requested check:** Inspect compressor relay and clean condenser coils",
    technicianNotesMarkdown:
      "- [ ] Inspect outdoor condenser unit\n- [ ] Check refrigerant pressure",
    updatesTimeline: [
      {
        id: "UPD-1047-1",
        timestamp: "2026-12-11 08:15 AM",
        updatedBy: "Maria Lopez (Admin)",
        status: "Assigned",
        note: "Assigned to Juan Dela Cruz with Urgent priority.",
      },
    ],
  },
  {
    id: "SR-1045",
    title: "Leaking Faucet & Sink Drain",
    building: "Science Building",
    floor: "1st Floor",
    roomNumber: "Lab 103",
    location: "Science Building · 1st Floor, Lab 103",
    specificLocationDetails: "Lab bench #3 stainless steel sink",
    submittedBy: "Angela Reyes · Faculty",
    requesterEmail: "angela.reyes@jdjs.edu",
    dateSubmitted: "2026-12-08",
    status: "In Progress",
    assignedDate: "Dec 9, 2026",
    assignedDateIso: "2026-12-09",
    expectedCompletionDate: "2026-12-10",
    assignedAdmin: "Maria Lopez",
    assignedTo: "Juan Dela Cruz",
    assignedToId: "JDJS-STF-1001",
    acceptedByStaff: true,
    adminInstructions:
      "Shut off supply valve first and coordinate with Lab Coordinator.",
    priority: "High",
    category: "Plumbing & Structural",
    attachment: "science-lab-faucet.jpg",
    descriptionMarkdown:
      "Main sink faucet at lab bench #3 drips continuously even when valve is fully closed.\n\n- **Note:** Shut-off valve underneath sink is currently closed to prevent water waste",
    technicianNotesMarkdown:
      "- [x] Shut off supply valve\n- [ ] Replace worn `3/8\"` ceramic cartridge",
    updatesTimeline: [
      {
        id: "UPD-1045-1",
        timestamp: "2026-12-09 09:00 AM",
        updatedBy: "Maria Lopez (Admin)",
        status: "Assigned",
        note: "Assigned to Juan Dela Cruz.",
      },
      {
        id: "UPD-1045-2",
        timestamp: "2026-12-09 11:30 AM",
        updatedBy: "Juan Dela Cruz",
        status: "In Progress",
        note: "Shut off supply valve and disassembled faucet cartridge for measurement.",
      },
    ],
  },
  {
    id: "SR-1044",
    title: "Loose Door Hinge & Closer",
    building: "Engineering Building",
    floor: "1st Floor",
    roomNumber: "Room 105",
    location: "Engineering Building · 1st Floor, Room 105",
    specificLocationDetails: "Main hallway entrance door",
    submittedBy: "Paolo Garcia · Faculty",
    requesterEmail: "paolo.garcia@jdjs.edu",
    dateSubmitted: "2026-12-09",
    status: "On Hold",
    assignedDate: "Dec 9, 2026",
    assignedDateIso: "2026-12-09",
    expectedCompletionDate: "2026-12-13",
    assignedAdmin: "Maria Lopez",
    assignedTo: "Juan Dela Cruz",
    assignedToId: "JDJS-STF-1001",
    acceptedByStaff: true,
    onHoldReason: "Awaiting delivery of heavy-duty #12 stainless wood screws.",
    adminInstructions: "Secure door temporarily if sag worsens.",
    priority: "Medium",
    category: "Furniture & Fixtures",
    attachment: "door-hinge-room105.jpg",
    descriptionMarkdown:
      "Top hinge on the main classroom entry door has backed-out screws causing the door to sag slightly.",
    technicianNotesMarkdown:
      "- [x] Inspected door frame\n- [ ] Re-anchor hinge plate once #12 screws arrive",
    updatesTimeline: [
      {
        id: "UPD-1044-1",
        timestamp: "2026-12-09 10:00 AM",
        updatedBy: "Maria Lopez (Admin)",
        status: "Assigned",
        note: "Assigned to Juan Dela Cruz.",
      },
      {
        id: "UPD-1044-2",
        timestamp: "2026-12-10 02:15 PM",
        updatedBy: "Juan Dela Cruz",
        status: "On Hold",
        note: "Placed on hold: Awaiting delivery of heavy-duty #12 stainless wood screws.",
      },
    ],
  },
  {
    id: "SR-1041",
    title: "Flickering Study Hall LED Troffer",
    building: "Library",
    floor: "2nd Floor",
    roomNumber: "East Study Area",
    location: "Library · 2nd Floor, East Study Area",
    specificLocationDetails: "Above study tables 4–6",
    submittedBy: "Lina Mendoza · Staff",
    requesterEmail: "lina.mendoza@jdjs.edu",
    dateSubmitted: "2026-12-04",
    status: "Completed",
    assignedDate: "Dec 5, 2026",
    assignedDateIso: "2026-12-05",
    expectedCompletionDate: "2026-12-06",
    assignedAdmin: "Maria Lopez",
    assignedTo: "Juan Dela Cruz",
    assignedToId: "JDJS-STF-1001",
    acceptedByStaff: true,
    priority: "Medium",
    category: "Safety & Lighting",
    attachment: "library-2f-light.jpg",
    descriptionMarkdown:
      "Overhead LED troffer above the 2nd floor east study tables was flickering and went dark.",
    technicianNotesMarkdown:
      "- [x] Replaced faulty LED driver ballast\n- [x] Verified lumen output and switch operation",
    updatesTimeline: [
      {
        id: "UPD-1041-1",
        timestamp: "2026-12-05 08:30 AM",
        updatedBy: "Maria Lopez (Admin)",
        status: "Assigned",
        note: "Assigned to Juan Dela Cruz.",
      },
      {
        id: "UPD-1041-2",
        timestamp: "2026-12-05 03:45 PM",
        updatedBy: "Juan Dela Cruz",
        status: "Completed",
        note: "Completed ballast replacement and verified lighting.",
      },
    ],
    completionReport: {
      workPerformed: "Replaced faulty LED driver ballast and tested fixture.",
      completionDescription:
        "Isolated branch circuit, replaced 40W LED driver, and confirmed steady illumination across East Study Area.",
      completionDate: "2026-12-05",
      afterPhotos: [
        {
          name: "library-2f-light-fixed.jpg",
          url: "/campus-bg.jpg",
        },
      ],
      additionalRemarks: "Verified with Library staff on duty.",
      materialsUsed: "40W LED Driver Ballast, Heat-shrink connectors",
      equipmentUsed: "Insulated ladder, Digital multimeter",
      submittedAt: "2026-12-05 03:45 PM",
      submittedBy: "Juan Dela Cruz",
      reviewStatus: "Approved",
      reviewedBy: "Maria Lopez",
      reviewedAt: "2026-12-05 04:30 PM",
    },
  },
  {
    id: "SR-1039",
    title: "Cafeteria Exhaust Fan Vibration",
    building: "Student Center",
    floor: "1st Floor",
    roomNumber: "Kitchen Wing",
    location: "Student Center · 1st Floor, Kitchen Wing",
    submittedBy: "Elena Cruz · Staff",
    dateSubmitted: "2026-12-03",
    status: "Assigned",
    assignedDate: "Dec 4, 2026",
    assignedDateIso: "2026-12-04",
    expectedCompletionDate: "2026-12-08",
    assignedAdmin: "Maria Lopez",
    assignedTo: "Pedro Reyes",
    assignedToId: "JDJS-STF-1002",
    priority: "Low",
    category: "HVAC & Climate",
    descriptionMarkdown:
      "Exhaust fan #2 vibrates loudly when running at high speed.",
    technicianNotesMarkdown: "",
    updatesTimeline: [],
  },
];

export const INITIAL_CREW_NOTIFICATIONS: CrewNotification[] = [
  {
    id: "CNOTIF-1",
    requestId: "SR-1047",
    title: "New Urgent Assignment: Broken Air Conditioner",
    message:
      "Assigned to Main Building · Room 201 by Admin Maria Lopez. Due Dec 12, 2026.",
    type: "Assignment",
    time: "Today, 8:15 AM",
    read: false,
  },
  {
    id: "CNOTIF-2",
    requestId: "SR-1045",
    title: "Overdue Task Alert: Leaking Faucet & Sink Drain",
    message:
      "Expected completion date (Dec 10, 2026) has passed. Please update progress.",
    type: "Overdue",
    time: "Today, 7:00 AM",
    read: false,
  },
  {
    id: "CNOTIF-3",
    requestId: "SR-1044",
    title: "Admin Instruction Added: Loose Door Hinge",
    message: "Maria Lopez: Secure door temporarily if sag worsens.",
    type: "Instruction",
    time: "Dec 10, 2:30 PM",
    read: true,
  },
];
