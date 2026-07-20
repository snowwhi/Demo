-- ============================================================
-- Lead & Attendance Management System — MySQL schema
-- Matches frontend types: Employee, Lead, LeadStatus, AttendanceSession
-- Engine: InnoDB (required for foreign keys), utf8mb4 for full unicode support
-- ============================================================

CREATE DATABASE IF NOT EXISTS lead_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE lead_management;

-- ------------------------------------------------------------
-- Clean slate for development: drop everything first, in reverse
-- dependency order (children before parents), so this script can be
-- re-run safely while the schema is still changing. Remove this
-- block once you're on production data you don't want to lose.
-- ------------------------------------------------------------
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS attendance_sessions;
DROP TABLE IF EXISTS lead_edit_history;
DROP TABLE IF EXISTS lead_sources;
DROP TABLE IF EXISTS leads;
DROP TABLE IF EXISTS employees;

-- ------------------------------------------------------------
-- employees
-- Maps to: Employee { id, name, email, phone, role, status, joinedAt }
-- Adds password_hash + current_session_token, needed by the backend
-- but not part of the frontend-facing type (never sent to the client).
-- ------------------------------------------------------------
CREATE TABLE employees (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name                    VARCHAR(150)      NOT NULL,
  email                   VARCHAR(150)      NOT NULL,
  password_hash           VARCHAR(255)      NOT NULL,
  phone                   VARCHAR(20)       NULL,
  role                    ENUM('employee','admin') NOT NULL DEFAULT 'employee',
  status                  ENUM('active','inactive') NOT NULL DEFAULT 'active',
  current_session_token   VARCHAR(255)      NULL,          -- enforces one-login-at-a-time
  joined_at               DATE              NOT NULL,       -- joinedAt
  created_at              TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP
                                             ON UPDATE CURRENT_TIMESTAMP,

  UNIQUE KEY uq_employees_email (email)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- leads
-- Maps to: Lead { id, employeeId, clientName, country, countryCode,
--                 phone, sourceLink, screenshotUrl, notes, status,
--                 meetingDate, hotReviewedByAdmin, createdAt, updatedAt }
-- Note: `sources` (plural, array in the frontend type) is NOT a column
-- here — it lives in its own lead_sources table below, since a lead
-- can have more than one source (e.g. ["Facebook", "WhatsApp"]).
-- Note: `editHistory` (array in the frontend type) lives in its own
-- lead_edit_history table below, for the same reason.
-- ------------------------------------------------------------
CREATE TABLE leads (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_id             INT UNSIGNED      NOT NULL,       -- employeeId
  client_name             VARCHAR(150)      NOT NULL,       -- clientName
  country                 VARCHAR(100)      NOT NULL,
  country_code            VARCHAR(10)       NOT NULL,       -- countryCode, e.g. "+92"
  phone                   VARCHAR(20)       NOT NULL,
  source_link             VARCHAR(500)      NULL,           -- sourceLink
  screenshot_url          VARCHAR(500)      NULL,           -- screenshotUrl
  notes                   TEXT              NULL,
  status                  ENUM('new','hot','converted') NOT NULL DEFAULT 'new',
  meeting_date            DATETIME          NULL,           -- meetingDate
  hot_reviewed_by_admin   TINYINT(1)        NOT NULL DEFAULT 0, -- hotReviewedByAdmin
  created_at              TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP, -- createdAt
  updated_at              TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP
                                             ON UPDATE CURRENT_TIMESTAMP,        -- updatedAt

  CONSTRAINT fk_leads_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,

  INDEX idx_leads_employee_id (employee_id),
  INDEX idx_leads_status (status),
  INDEX idx_leads_created_at (created_at),
  INDEX idx_leads_phone (phone)          -- speeds up duplicate-number checks
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- lead_sources
-- Maps to: Lead.sources (string array)
-- One row per source tagged on a lead — supports a lead having
-- multiple sources, e.g. Facebook AND WhatsApp on the same lead.
-- ------------------------------------------------------------
CREATE TABLE lead_sources (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id                 INT UNSIGNED      NOT NULL,
  source                  ENUM('Facebook','WhatsApp','Instagram','LinkedIn',
                                'Website','Referral','Other') NOT NULL,
  other_label             VARCHAR(100)      NULL,           -- free text if source = 'Other'

  CONSTRAINT fk_lead_sources_lead
    FOREIGN KEY (lead_id) REFERENCES leads(id)
    ON DELETE CASCADE ON UPDATE CASCADE,

  UNIQUE KEY uq_lead_source (lead_id, source),  -- same source can't be added twice to one lead
  INDEX idx_lead_sources_lead_id (lead_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- lead_edit_history
-- Maps to: Lead.editHistory (array)
-- One row per field change, on every edit (employee same-day edits,
-- or admin edits at any time).
-- ------------------------------------------------------------
CREATE TABLE lead_edit_history (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id                 INT UNSIGNED      NOT NULL,
  edited_by               INT UNSIGNED      NOT NULL,       -- FK -> employees.id (employee or admin)
  field_changed           VARCHAR(100)      NOT NULL,
  old_value               TEXT              NULL,
  new_value               TEXT              NULL,
  edited_at               TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_edit_history_lead
    FOREIGN KEY (lead_id) REFERENCES leads(id)
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT fk_edit_history_employee
    FOREIGN KEY (edited_by) REFERENCES employees(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,

  INDEX idx_edit_history_lead_id (lead_id),
  INDEX idx_edit_history_edited_at (edited_at)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- attendance_sessions
-- Maps to: AttendanceSession { id, employeeId, loginTime, logoutTime,
--                              lastSeenAt, date, activeMinutes, idleMinutes }
-- ------------------------------------------------------------
CREATE TABLE attendance_sessions (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_id             INT UNSIGNED      NOT NULL,       -- employeeId
  login_time              DATETIME          NOT NULL,       -- loginTime
  logout_time             DATETIME          NULL,           -- logoutTime (null while session is open)
  last_seen_at            DATETIME          NULL,           -- lastSeenAt (heartbeat timestamp)
  date                    DATE              NOT NULL,       -- date (local calendar day of the session)
  active_minutes          INT UNSIGNED      NOT NULL DEFAULT 0, -- activeMinutes
  idle_minutes            INT UNSIGNED      NOT NULL DEFAULT 0, -- idleMinutes

  CONSTRAINT fk_sessions_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,

  INDEX idx_sessions_employee_id (employee_id),
  INDEX idx_sessions_date (date)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- activity_logs
-- Granular timeline behind attendance_sessions.active_minutes /
-- idle_minutes — one row per active-or-idle period within a session,
-- instead of just the daily totals. This is what backs a detailed
-- "activity timeline" view (e.g. "idle from 2:15pm to 2:40pm") and
-- is also what active_minutes/idle_minutes on attendance_sessions
-- should be calculated FROM (kept as a cached total there for fast
-- dashboard reads, recalculated whenever a new log row closes out).
-- ------------------------------------------------------------
CREATE TABLE activity_logs (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id              INT UNSIGNED      NOT NULL,
  employee_id             INT UNSIGNED      NOT NULL,       -- denormalized, avoids a join for most queries
  event_type              ENUM('active','idle') NOT NULL,
  start_time              DATETIME          NOT NULL,
  end_time                DATETIME          NULL,           -- null while the period is still ongoing
  duration_minutes        INT UNSIGNED      NULL,           -- filled in once end_time is set

  CONSTRAINT fk_activity_logs_session
    FOREIGN KEY (session_id) REFERENCES attendance_sessions(id)
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT fk_activity_logs_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,

  INDEX idx_activity_logs_session_id (session_id),
  INDEX idx_activity_logs_employee_id (employee_id),
  INDEX idx_activity_logs_start_time (start_time)
) ENGINE=InnoDB;
