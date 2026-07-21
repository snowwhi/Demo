import { Employee, Lead, AttendanceSession, ActivityLog, DashboardStats, LeadsBySource, LeadsByEmployee, LeadStatus } from '../store/types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('lms_token');
  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };

  // Only set Content-Type to application/json if not provided and body is not FormData
  if (!headers['Content-Type'] && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return {} as T;
  }

  const text = await response.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    data = { message: text };
  }

  if (!response.ok) {
    throw new ApiError(response.status, data.error || data.message || 'API Request Failed');
  }

  // Backend wraps successful responses as { success: true, data: {...} }.
  // Unwrap here so every caller in this file receives the inner payload
  // directly, instead of each endpoint having to know about the envelope.
  if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
    return data.data as T;
  }

  return data;
}

export const api = {
  auth: {
    employeeLogin: (email: string, password: string, forceLogin?: boolean) => 
      request<{ token: string, employee: Employee, sessionId: string }>('/auth/employee/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, forceLogin })
      }),
    adminLogin: (email: string, password: string) => 
      request<{ token: string, employee: Employee, sessionId: string }>('/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      }),
    forceLogin: (email: string, password: string) => 
      request<{ token: string, employee: Employee, sessionId: string }>('/auth/force-login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      }),
    logout: () => 
      request<{ message: string }>('/auth/logout', { method: 'POST' }),
    heartbeat: () => 
      request<{ message: string }>('/auth/heartbeat', { method: 'POST' }),
    forgotPassword: (email: string) => 
      request<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email })
      }),
    resetPassword: (token: string, newPassword: string) => 
      request<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword })
      }),
  },
  leads: {
    getMine: (filters?: Record<string, any>) => {
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([k, v]) => {
          if (v !== undefined && v !== '') params.append(k, String(v));
        });
      }
      return request<Lead[]>(`/leads/mine?${params.toString()}`);
    },
    getAll: (filters?: Record<string, any>) => {
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([k, v]) => {
          if (v !== undefined && v !== '') params.append(k, String(v));
        });
      }
      return request<Lead[]>(`/leads?${params.toString()}`);
    },
    getById: (id: string) => 
      request<Lead>(`/leads/${id}`),
    create: (formData: FormData) => 
      request<Lead>('/leads', {
        method: 'POST',
        body: formData
      }),
    update: (id: string, formData: FormData) => 
      request<Lead>(`/leads/${id}`, {
        method: 'PATCH',
        body: formData
      }),
    delete: (id: string) => 
      request<{ message: string }>(`/leads/${id}`, { method: 'DELETE' }),
    updateStatus: (id: string, status: LeadStatus) => 
      request<Lead>(`/leads/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      }),
    scheduleMeeting: (id: string, meetingDate: string) => 
      request<Lead>(`/leads/${id}/meeting`, {
        method: 'PATCH',
        body: JSON.stringify({ meetingDate })
      }),
    reviewHot: (id: string) => 
      request<Lead>(`/leads/${id}/review-hot`, { method: 'PATCH' }),
    getUnreviewedHotCount: () => 
      request<{ count: number }>('/leads/hot/unreviewed-count'),
    getUpcomingMeetings: () => 
      request<Lead[]>('/leads/meetings/upcoming'),
    exportCsv: async (filters?: Record<string, any>) => {
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([k, v]) => {
          if (v !== undefined && v !== '') params.append(k, String(v));
        });
      }
      const token = localStorage.getItem('lms_token');
      const response = await fetch(`${API_URL}/leads/export?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) throw new Error('Export failed');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `leads_export_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    }
  },
  employees: {
    getAll: () => 
      request<{ employees: Employee[] }>('/employees'),
    getById: (id: string) => 
      request<Employee>(`/employees/${id}`),
    create: (data: Partial<Employee> & { password?: string }) => 
      request<Employee>('/employees', {
        method: 'POST',
        body: JSON.stringify(data)
      }),
    update: (id: string, data: Partial<Employee> & { password?: string }) => 
      request<Employee>(`/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data)
      }),
    updateStatus: (id: string, status: string) => 
      request<Employee>(`/employees/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      }),
    forceLogout: (id: string) => 
      request<{ message: string }>(`/employees/${id}/force-logout`, { method: 'POST' }),
  },
  attendance: {
    getByEmployee: (employeeId: string, dateFrom?: string, dateTo?: string) => {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      return request<{ sessions: AttendanceSession[] }>(`/attendance/${employeeId}?${params.toString()}`);
    }
  },
  activity: {
    log: (eventType: 'active' | 'idle') => 
      request<{ message: string }>('/activity/log', {
        method: 'POST',
        body: JSON.stringify({ eventType })
      }),
    getTimeline: (sessionId: string) => 
      request<{ timeline: ActivityLog[] }>(`/activity/${sessionId}/timeline`),
  },
  dashboard: {
    getStats: (dateFrom?: string, dateTo?: string) => {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      return request<DashboardStats>(`/dashboard/stats?${params.toString()}`);
    },
    getLeadsByStatus: (dateFrom?: string, dateTo?: string) => {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      return request<any[]>(`/dashboard/leads-by-status?${params.toString()}`);
    },
    getLeadsByEmployee: (dateFrom?: string, dateTo?: string) => {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      return request<LeadsByEmployee[]>(`/dashboard/leads-by-employee?${params.toString()}`);
    }
  }
};