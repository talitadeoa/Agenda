-- ============================================================================
-- Security Hardening Migration for Better Auth Tables
-- 
-- This migration hardens the Better Auth tables (user, session, account, verification)
-- by enabling RLS and implementing strict access policies.
--
-- IMPORTANT: This is idempotent and safe to run multiple times.
-- ============================================================================

-- ============================================================================
-- 1. Enable RLS on Better Auth tables
-- ============================================================================

ALTER TABLE IF EXISTS "user" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "verification" ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. Revoke all permissions from anon and authenticated on sensitive tables
-- ============================================================================

-- Revoke all from session table (backend-only)
REVOKE ALL ON "session" FROM anon;
REVOKE ALL ON "session" FROM authenticated;

-- Revoke all from account table (backend-only)
REVOKE ALL ON "account" FROM anon;
REVOKE ALL ON "account" FROM authenticated;

-- Revoke all from verification table (backend-only)
REVOKE ALL ON "verification" FROM anon;
REVOKE ALL ON "verification" FROM authenticated;

-- Revoke all from user table before re-granting minimal permissions
REVOKE ALL ON "user" FROM anon;
REVOKE ALL ON "user" FROM authenticated;

-- ============================================================================
-- 3. Drop existing policies if they exist (idempotent cleanup)
-- ============================================================================

DO $$ 
BEGIN
    -- Drop user table policies
    DROP POLICY IF EXISTS "users_select_own" ON "user";
    DROP POLICY IF EXISTS "users_update_own" ON "user";
    DROP POLICY IF EXISTS "users_insert_deny" ON "user";
    DROP POLICY IF EXISTS "users_delete_deny" ON "user";
    
    -- Drop session table policies (deny all client-side)
    DROP POLICY IF EXISTS "sessions_deny_all_select" ON "session";
    DROP POLICY IF EXISTS "sessions_deny_all_insert" ON "session";
    DROP POLICY IF EXISTS "sessions_deny_all_update" ON "session";
    DROP POLICY IF EXISTS "sessions_deny_all_delete" ON "session";
    
    -- Drop account table policies (deny all client-side)
    DROP POLICY IF EXISTS "accounts_deny_all_select" ON "account";
    DROP POLICY IF EXISTS "accounts_deny_all_insert" ON "account";
    DROP POLICY IF EXISTS "accounts_deny_all_update" ON "account";
    DROP POLICY IF EXISTS "accounts_deny_all_delete" ON "account";
    
    -- Drop verification table policies (deny all client-side)
    DROP POLICY IF EXISTS "verifications_deny_all_select" ON "verification";
    DROP POLICY IF EXISTS "verifications_deny_all_insert" ON "verification";
    DROP POLICY IF EXISTS "verifications_deny_all_update" ON "verification";
    DROP POLICY IF EXISTS "verifications_deny_all_delete" ON "verification";
END $$;

-- ============================================================================
-- 4. Create RLS policies for "user" table
-- ============================================================================

-- Allow authenticated users to read only their own record
CREATE POLICY "users_select_own" ON "user"
    FOR SELECT
    TO authenticated
    USING (id = auth.uid()::text);

-- Allow authenticated users to update only their own record
CREATE POLICY "users_update_own" ON "user"
    FOR UPDATE
    TO authenticated
    USING (id = auth.uid()::text)
    WITH CHECK (id = auth.uid()::text);

-- Deny direct INSERT from clients (user creation must go through auth flow)
CREATE POLICY "users_insert_deny" ON "user"
    FOR INSERT
    TO authenticated
    WITH CHECK (false);

-- Deny direct DELETE from clients
CREATE POLICY "users_delete_deny" ON "user"
    FOR DELETE
    TO authenticated
    USING (false);

-- ============================================================================
-- 5. Create RLS policies for "session" table (deny all client-side access)
-- ============================================================================

-- Session management must happen through service role only
CREATE POLICY "sessions_deny_all_select" ON "session"
    FOR SELECT
    TO authenticated
    USING (false);

CREATE POLICY "sessions_deny_all_insert" ON "session"
    FOR INSERT
    TO authenticated
    WITH CHECK (false);

CREATE POLICY "sessions_deny_all_update" ON "session"
    FOR UPDATE
    TO authenticated
    USING (false)
    WITH CHECK (false);

CREATE POLICY "sessions_deny_all_delete" ON "session"
    FOR DELETE
    TO authenticated
    USING (false);

-- ============================================================================
-- 6. Create RLS policies for "account" table (deny all client-side access)
-- ============================================================================

-- Account management must happen through service role only
CREATE POLICY "accounts_deny_all_select" ON "account"
    FOR SELECT
    TO authenticated
    USING (false);

CREATE POLICY "accounts_deny_all_insert" ON "account"
    FOR INSERT
    TO authenticated
    WITH CHECK (false);

CREATE POLICY "accounts_deny_all_update" ON "account"
    FOR UPDATE
    TO authenticated
    USING (false)
    WITH CHECK (false);

CREATE POLICY "accounts_deny_all_delete" ON "account"
    FOR DELETE
    TO authenticated
    USING (false);

-- ============================================================================
-- 7. Create RLS policies for "verification" table (deny all client-side access)
-- ============================================================================

-- Verification tokens must be managed through service role only
CREATE POLICY "verifications_deny_all_select" ON "verification"
    FOR SELECT
    TO authenticated
    USING (false);

CREATE POLICY "verifications_deny_all_insert" ON "verification"
    FOR INSERT
    TO authenticated
    WITH CHECK (false);

CREATE POLICY "verifications_deny_all_update" ON "verification"
    FOR UPDATE
    TO authenticated
    USING (false)
    WITH CHECK (false);

CREATE POLICY "verifications_deny_all_delete" ON "verification"
    FOR DELETE
    TO authenticated
    USING (false);

-- ============================================================================
-- 8. Grant minimal permissions to authenticated on "user" table only
-- ============================================================================

-- Only allow SELECT and UPDATE on user table (controlled by RLS policies above)
GRANT SELECT, UPDATE ON "user" TO authenticated;

-- ============================================================================
-- 9. Ensure service_role bypasses RLS for backend operations
-- ============================================================================

-- Service role should have full access (this is default in Supabase)
-- These GRANTs ensure backend can still operate normally
GRANT ALL ON "user" TO service_role;
GRANT ALL ON "session" TO service_role;
GRANT ALL ON "account" TO service_role;
GRANT ALL ON "verification" TO service_role;

-- ============================================================================
-- Notes:
-- 
-- - This migration does NOT affect existing Agendatables (pages, routines, 
--   notes, backlog, profiles) which maintain their existing RLS policies.
-- 
-- - The "session", "account", and "verification" tables are completely locked
--   down from client-side access. All operations on these tables must go 
--   through the service_role (backend/server-side).
-- 
-- - The "user" table allows authenticated users to read and update only their
--   own record using auth.uid()::text comparison.
-- 
-- - To verify policies after running:
--   SELECT tablename, policyname, cmd, qual FROM pg_policies 
--   WHERE schemaname = 'public' AND tablename IN ('user','session','account','verification');
-- ============================================================================
