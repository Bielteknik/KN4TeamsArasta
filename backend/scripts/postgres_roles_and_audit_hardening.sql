-- ARASTA Production PostgreSQL 17 Role Separation & Audit Hardening Script
-- Run as PostgreSQL superuser / database owner during production provisioning.
-- Replace placeholder passwords before execution.

-- 1. Dedicated migration/DDL role (used ONLY in CI/CD or maintenance windows)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arasta_migrator') THEN
        CREATE ROLE arasta_migrator WITH LOGIN PASSWORD 'REPLACE_WITH_STRONG_MIGRATOR_PASSWORD' NOSUPERUSER NOCREATEDB NOCREATEROLE;
    END IF;
END $$;

-- 2. Dedicated runtime application role (least-privilege DML only, no DDL)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arasta_app') THEN
        CREATE ROLE arasta_app WITH LOGIN PASSWORD 'REPLACE_WITH_STRONG_APP_PASSWORD' NOSUPERUSER NOCREATEDB NOCREATEROLE;
    END IF;
END $$;

-- 3. Grant schema usage
GRANT USAGE ON SCHEMA public TO arasta_app;
GRANT USAGE, CREATE ON SCHEMA public TO arasta_migrator;

-- 4. Runtime permissions for identity tables
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    identity_users,
    identity_roles,
    identity_user_roles,
    identity_user_claims,
    identity_user_logins,
    identity_role_claims,
    identity_user_tokens,
    identity_refresh_tokens
TO arasta_app;

-- 5. Append-only permissions for audit_logs (SELECT + INSERT ONLY; no UPDATE or DELETE)
REVOKE ALL ON TABLE audit_logs FROM PUBLIC;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE audit_logs FROM arasta_app;
GRANT SELECT, INSERT ON TABLE audit_logs TO arasta_app;

-- 6. Prevent arasta_app from reading/modifying EF migrations history
REVOKE ALL ON TABLE __ef_migrations_history FROM arasta_app;
