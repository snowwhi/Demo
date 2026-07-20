export type Role = "employee" | "admin";
export type LeadStatus = "new" | "hot" | "converted";

export interface Employee {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: "active" | "inactive";
  joinedAt: string;
  avatarUrl?: string;
}

export interface LeadEdit {
  at: string;
  by: string;
  byName: string;
  field: string;
  from: string;
  to: string;
}

export interface Lead {
  id: string;
  employeeId: string;
  clientName: string;
  country: string;
  countryCode: string;
  phone: string;
  /** One or more sources (Facebook, WhatsApp, etc.) */
  sources: string[];
  sourceLink: string;
  screenshotUrl: string;
  notes: string;
  status: LeadStatus;
  meetingDate: string | null;
  hotReviewedByAdmin: boolean;
  createdAt: string;
  updatedAt: string;
  editHistory: LeadEdit[];
}

export interface AttendanceSession {
  id: string;
  employeeId: string;
  loginTime: string;
  logoutTime: string | null;
  lastSeenAt: string;
  date: string;
  activeMinutes: number;
  idleMinutes: number;
}
