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
DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS attendance_sessions;
DROP TABLE IF EXISTS lead_edit_history;
DROP TABLE IF EXISTS lead_sources;
DROP TABLE IF EXISTS leads;
DROP TABLE IF EXISTS employees;

-- ------------------------------------------------------------
-- employees
-- ------------------------------------------------------------
CREATE TABLE employees (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name                    VARCHAR(150)      NOT NULL,
  email                   VARCHAR(150)      NOT NULL,
  password_hash           VARCHAR(255)      NOT NULL,
  phone                   VARCHAR(20)       NULL,
  role                    ENUM('employee','admin') NOT NULL DEFAULT 'employee',
  status                  ENUM('active','inactive') NOT NULL DEFAULT 'active',
  current_session_token   VARCHAR(255)      NULL,
  joined_at               DATE              NOT NULL,
  created_at              TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP
                                             ON UPDATE CURRENT_TIMESTAMP,

  UNIQUE KEY uq_employees_email (email)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- leads
-- ------------------------------------------------------------
CREATE TABLE leads (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_id             INT UNSIGNED      NOT NULL,
  client_name             VARCHAR(150)      NOT NULL,
  country                 VARCHAR(100)      NOT NULL,
  country_code            VARCHAR(10)       NOT NULL,
  phone                   VARCHAR(20)       NOT NULL,
  source_link             VARCHAR(500)      NULL,
  screenshot_url          VARCHAR(500)      NULL,
  notes                   TEXT              NULL,
  status                  ENUM('new','hot','converted') NOT NULL DEFAULT 'new',
  meeting_date            DATETIME          NULL,
  hot_reviewed_by_admin   TINYINT(1)        NOT NULL DEFAULT 0,
  created_at              TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP
                                             ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_leads_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,

  INDEX idx_leads_employee_id (employee_id),
  INDEX idx_leads_status (status),
  INDEX idx_leads_created_at (created_at),
  INDEX idx_leads_phone (phone)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- lead_sources
-- ------------------------------------------------------------
CREATE TABLE lead_sources (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id                 INT UNSIGNED      NOT NULL,
  source                  ENUM('Facebook','WhatsApp','Instagram','LinkedIn',
                                'Website','Referral','Other') NOT NULL,
  other_label             VARCHAR(100)      NULL,

  CONSTRAINT fk_lead_sources_lead
    FOREIGN KEY (lead_id) REFERENCES leads(id)
    ON DELETE CASCADE ON UPDATE CASCADE,

  UNIQUE KEY uq_lead_source (lead_id, source),
  INDEX idx_lead_sources_lead_id (lead_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- lead_edit_history
-- ------------------------------------------------------------
CREATE TABLE lead_edit_history (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id                 INT UNSIGNED      NOT NULL,
  edited_by               INT UNSIGNED      NOT NULL,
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
-- ------------------------------------------------------------
CREATE TABLE attendance_sessions (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_id             INT UNSIGNED      NOT NULL,
  login_time              DATETIME          NOT NULL,
  logout_time             DATETIME          NULL,
  last_seen_at            DATETIME          NULL,
  date                    DATE              NOT NULL,
  active_minutes          INT UNSIGNED      NOT NULL DEFAULT 0,
  idle_minutes            INT UNSIGNED      NOT NULL DEFAULT 0,

  CONSTRAINT fk_sessions_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,

  INDEX idx_sessions_employee_id (employee_id),
  INDEX idx_sessions_date (date)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- activity_logs
-- ------------------------------------------------------------
CREATE TABLE activity_logs (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id              INT UNSIGNED      NOT NULL,
  employee_id             INT UNSIGNED      NOT NULL,
  event_type              ENUM('active','idle') NOT NULL,
  start_time              DATETIME          NOT NULL,
  end_time                DATETIME          NULL,
  duration_minutes        INT UNSIGNED      NULL,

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

-- ------------------------------------------------------------
-- password_reset_tokens (backend auth — not part of frontend types)
-- ------------------------------------------------------------
CREATE TABLE password_reset_tokens (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_id             INT UNSIGNED      NOT NULL,
  token                   VARCHAR(255)      NOT NULL,
  expires_at              DATETIME          NOT NULL,
  used                    TINYINT(1)        NOT NULL DEFAULT 0,
  created_at              TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_reset_tokens_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE CASCADE ON UPDATE CASCADE,

  UNIQUE KEY uq_reset_token (token),
  INDEX idx_reset_tokens_employee_id (employee_id)
) ENGINE=InnoDB;
