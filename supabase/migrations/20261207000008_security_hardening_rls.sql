-- ============================================================================
-- KIA GRANT MANAGEMENT SYSTEM 2.0
-- Migration 008: Security Hardening (RLS, Append-Only Audit, Scoped Uploads,
--                Separation of Duties on Payments, Fixed search_path)
-- Date: 2026-12-07
-- ============================================================================

-- 1. Fix mutable search_path on SECURITY DEFINER helper functions
CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_users
    WHERE (auth_user_id = auth.uid() OR lower(email) = lower(auth.jwt() ->> 'email'))
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS staff_role_enum
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.staff_users
  WHERE (auth_user_id = auth.uid() OR lower(email) = lower(auth.jwt() ->> 'email'))
    AND is_active = true
  LIMIT 1;
$$;

-- 2. Enable RLS on previously unprotected core tables (case_assignments, agreements, audit_events)
ALTER TABLE case_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active staff access case assignments" ON case_assignments;
CREATE POLICY "Active staff access case assignments"
  ON case_assignments FOR ALL
  TO authenticated
  USING (public.is_active_staff())
  WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "Active staff access agreements" ON agreements;
CREATE POLICY "Active staff access agreements"
  ON agreements FOR ALL
  TO authenticated
  USING (public.is_active_staff())
  WITH CHECK (public.is_active_staff());

-- 3. Make audit_events strictly APPEND-ONLY (SELECT & INSERT only; never UPDATE/DELETE)
REVOKE UPDATE, DELETE ON audit_events FROM authenticated, anon;
GRANT SELECT, INSERT ON audit_events TO authenticated;

DROP POLICY IF EXISTS "Active staff can read audit events" ON audit_events;
CREATE POLICY "Active staff can read audit events"
  ON audit_events FOR SELECT
  TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "Active staff can append audit events" ON audit_events;
CREATE POLICY "Active staff can append audit events"
  ON audit_events FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_staff());

-- Prevent hard deletion of staff_users (deactivate via is_active = false instead)
REVOKE DELETE ON staff_users FROM authenticated, anon;

-- 4. Enforce Separation of Duties on payments table in RLS
--    Any active staff can view or log unverified payments;
--    ONLY Finance Officer or CEO can verify/update payments; ONLY CEO can delete.
DROP POLICY IF EXISTS "Active staff access payments" ON payments;

DROP POLICY IF EXISTS "Active staff can view payments" ON payments;
CREATE POLICY "Active staff can view payments"
  ON payments FOR SELECT
  TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "Active staff can insert unverified payments" ON payments;
CREATE POLICY "Active staff can insert unverified payments"
  ON payments FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_active_staff()
    AND (
      status <> 'verified'
      OR public.current_staff_role() IN ('finance_officer', 'ceo')
    )
  );

DROP POLICY IF EXISTS "Only finance or CEO can update payments" ON payments;
CREATE POLICY "Only finance or CEO can update payments"
  ON payments FOR UPDATE
  TO authenticated
  USING (public.current_staff_role() IN ('finance_officer', 'ceo'))
  WITH CHECK (public.current_staff_role() IN ('finance_officer', 'ceo'));

DROP POLICY IF EXISTS "Only CEO can delete payments" ON payments;
CREATE POLICY "Only CEO can delete payments"
  ON payments FOR DELETE
  TO authenticated
  USING (public.current_staff_role() = 'ceo');

-- 5. Restrict anonymous client document uploads to verified token-scoped paths
--    Required path format: <case_id>/<token>/<requirement_id>/<filename>
CREATE OR REPLACE FUNCTION public.is_valid_client_upload_path(p_object_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parts TEXT[];
BEGIN
  IF p_object_name IS NULL OR position('..' in p_object_name) > 0 THEN
    RETURN false;
  END IF;

  v_parts := string_to_array(p_object_name, '/');
  IF array_length(v_parts, 1) <> 4 THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.client_upload_tokens t
    JOIN public.case_doc_requirements r
      ON r.case_id = t.case_id
     AND r.id::text = v_parts[3]
    WHERE t.case_id::text = v_parts[1]
      AND t.token = v_parts[2]
      AND t.is_revoked = false
      AND now() <= t.expires_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_valid_client_upload_path(TEXT) TO anon, authenticated;

DROP POLICY IF EXISTS "Client token holders can upload documents" ON storage.objects;
CREATE POLICY "Client token holders can upload documents"
  ON storage.objects FOR INSERT
  TO anon
  WITH CHECK (
    bucket_id = 'client-documents'
    AND public.is_valid_client_upload_path(name)
  );

-- 6. Harden record_client_document_upload RPC to validate storage path ownership
CREATE OR REPLACE FUNCTION public.record_client_document_upload(
  p_token TEXT,
  p_requirement_id UUID,
  p_file_name TEXT,
  p_file_size TEXT,
  p_mime_type TEXT,
  p_storage_path TEXT,
  p_client_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tok client_upload_tokens%ROWTYPE;
  v_req case_doc_requirements%ROWTYPE;
  v_file JSONB;
  v_expected_prefix TEXT;
BEGIN
  SELECT * INTO v_tok FROM client_upload_tokens WHERE token = p_token;
  IF NOT FOUND OR v_tok.is_revoked OR now() > v_tok.expires_at THEN
    RAISE EXCEPTION 'Invalid, revoked, or expired upload token.';
  END IF;

  SELECT * INTO v_req FROM case_doc_requirements WHERE id = p_requirement_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Document requirement not found.';
  END IF;

  IF v_req.case_id <> v_tok.case_id THEN
    RAISE EXCEPTION 'ACCESS DENIED: Upload token does not match this client case.';
  END IF;

  IF p_storage_path IS NOT NULL AND length(trim(p_storage_path)) > 0 THEN
    v_expected_prefix := v_tok.case_id::text || '/' || v_tok.token || '/' || p_requirement_id::text || '/';
    IF position('..' in p_storage_path) > 0 OR left(p_storage_path, length(v_expected_prefix)) <> v_expected_prefix THEN
      RAISE EXCEPTION 'ACCESS DENIED: Storage path does not match authorized client upload scope.';
    END IF;
  END IF;

  v_file := jsonb_build_object(
    'id', 'file-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
    'fileName', p_file_name,
    'fileSize', p_file_size,
    'mimeType', p_mime_type,
    'storagePath', p_storage_path,
    'clientNote', COALESCE(p_client_note, ''),
    'uploadedAt', now(),
    'uploadedByType', 'client_link'
  );

  UPDATE case_doc_requirements
  SET
    status = 'under_review',
    uploaded_file = v_file,
    rejection_reason = '',
    notes = CASE WHEN COALESCE(p_client_note, '') <> '' THEN 'Client Note: ' || p_client_note ELSE notes END,
    updated_at = now()
  WHERE id = p_requirement_id;

  RETURN jsonb_build_object(
    'id', p_requirement_id,
    'status', 'under_review',
    'uploadedFile', v_file
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_client_document_upload(TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
