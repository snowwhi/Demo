import type { LeadStatus, Lead, Employee, AttendanceSession } from "@/store/types";

export const MOCK_EMPLOYEES: Employee[] = [
  { id: "e1", name: "Alex Johnson", email: "alex@example.com", phone: "+14155551001", role: "employee", status: "active", joinedAt: "2025-03-11" },
  { id: "e2", name: "Priya Patel",  email: "priya@example.com", phone: "+919812345678", role: "employee", status: "active", joinedAt: "2025-05-02" },
  { id: "e3", name: "Marcus Lee",   email: "marcus@example.com", phone: "+442071234567", role: "employee", status: "active", joinedAt: "2025-06-18" },
  { id: "e4", name: "Sara Ahmed",   email: "sara@example.com", phone: "+923001234567", role: "employee", status: "inactive", joinedAt: "2024-11-22" },
  { id: "a1", name: "Admin User",   email: "admin@example.com", phone: "+14155559999", role: "admin", status: "active", joinedAt: "2024-01-05" },
];

const SOURCES = ["Facebook", "WhatsApp", "Instagram", "LinkedIn", "Website", "Referral", "Other"] as const;
const STATUSES: LeadStatus[] = ["new", "hot", "converted"];
const COUNTRIES = [
  { code: "US", cc: "+1", name: "United States" },
  { code: "PK", cc: "+92", name: "Pakistan" },
  { code: "IN", cc: "+91", name: "India" },
  { code: "GB", cc: "+44", name: "United Kingdom" },
  { code: "AE", cc: "+971", name: "United Arab Emirates" },
];
const FIRST = ["Emma", "Liam", "Olivia", "Noah", "Ava", "Ethan", "Sophia", "Mia", "James", "Isabella", "Ali", "Fatima", "Rohan", "Zara", "Kenji", "Yuki"];
const LAST  = ["Chen", "Khan", "Garcia", "Smith", "Kumar", "Wong", "Silva", "Nakamura", "Ali", "Brown", "Nasser", "Kaur"];

function rand<T>(arr: readonly T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
function pad(n: number) { return String(Math.floor(1000000 + Math.random() * 9000000)).slice(0, n); }

function makeLead(i: number): Lead {
  const emp = MOCK_EMPLOYEES.filter(e => e.role === "employee")[i % 4];
  const country = rand(COUNTRIES);
  const source = rand(SOURCES);
  const status = i % 7 === 0 ? "converted" : i % 4 === 0 ? "hot" : "new";
  const daysAgo = Math.floor(Math.random() * 14);
  const created = new Date();
  created.setDate(created.getDate() - daysAgo);
  created.setHours(9 + Math.floor(Math.random() * 8), Math.floor(Math.random() * 60));
  return {
    id: `l${i + 1}`,
    employeeId: emp.id,
    clientName: `${rand(FIRST)} ${rand(LAST)}`,
    country: country.name,
    countryCode: country.cc,
    phone: pad(country.cc === "+1" ? 10 : 10),
    sources: i % 5 === 0 ? [source, "WhatsApp"] : [source],
    sourceLink: ["Facebook", "Instagram", "LinkedIn", "Website"].includes(source) ? `https://${source.toLowerCase()}.com/user${i}` : "",
    screenshotUrl: "",
    notes: i % 3 === 0 ? "Interested in premium plan, follow up next week." : "",
    status,
    meetingDate: status === "hot" && i % 2 === 0 ? new Date(Date.now() + (i % 6 + 1) * 86400000).toISOString() : null,
    hotReviewedByAdmin: status === "hot" ? i % 3 === 0 : false,
    createdAt: created.toISOString(),
    updatedAt: created.toISOString(),
    editHistory: [],
  };
}

export const MOCK_LEADS: Lead[] = Array.from({ length: 48 }, (_, i) => makeLead(i));

// Attendance sessions for last 7 days
export const MOCK_SESSIONS: AttendanceSession[] = (() => {
  const out: AttendanceSession[] = [];
  const emps = MOCK_EMPLOYEES.filter(e => e.role === "employee" && e.status === "active");
  for (const emp of emps) {
    for (let d = 0; d < 7; d++) {
      const day = new Date();
      day.setDate(day.getDate() - d);
      day.setHours(9, Math.floor(Math.random() * 20), 0, 0);
      const login = new Date(day);
      const logout = new Date(day);
      logout.setHours(17 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 60));
      const active = 60 * (5 + Math.floor(Math.random() * 3)) + Math.floor(Math.random() * 60);
      const idle = 60 * Math.floor(Math.random() * 2) + Math.floor(Math.random() * 45);
      out.push({
        id: `s-${emp.id}-${d}`,
        employeeId: emp.id,
        loginTime: login.toISOString(),
        logoutTime: logout.toISOString(),
        lastSeenAt: logout.toISOString(),
        date: day.toISOString().slice(0, 10),
        activeMinutes: active,
        idleMinutes: idle,
      });
    }
  }
  return out;
})();

export const DEMO_CREDENTIALS = {
  employee: { email: "alex@example.com", password: "demo123" },
  admin: { email: "admin@example.com", password: "admin123" },
};
