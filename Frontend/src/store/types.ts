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
  id?: string;
  leadId?: string;
  employeeId?: string;
  employeeName?: string;
  fieldEdited?: string;
  oldValue?: string;
  newValue?: string;
  editedAt?: string;
  // Mock fallback support for existing UI
  at?: string;
  by?: string;
  byName?: string;
  field?: string;
  from?: string;
  to?: string;
}

export interface Lead {
  id: string;
  employeeId: string;
  clientName: string;
  country: string;
  countryCode: string;
  phone: string;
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
  employeeName?: string;
  loginTime: string;
  logoutTime: string | null;
  lastSeenAt: string;
  date: string;
  activeMinutes: number;
  idleMinutes: number;
}

export interface ActivityLog {
  id: string;
  sessionId: string;
  employeeId: string;
  eventType: 'active' | 'idle';
  startTime: string;
  endTime: string | null;
  durationMinutes: number | null;
}

export interface DashboardStats {
  totalLeads: number;
  newLeads: number;
  hotLeads: number;
  convertedLeads: number;
  totalEmployees: number;
  activeEmployees: number;
  conversionRate: number;
}

export interface LeadsBySource {
  source: string;
  count: number;
}

export interface LeadsByEmployee {
  employeeId: string;
  employeeName: string;
  leadCount: number;
}
