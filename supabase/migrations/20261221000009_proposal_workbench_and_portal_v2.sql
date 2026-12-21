-- ============================================================================
-- KIA GRANT MANAGEMENT SYSTEM 2.0
-- Migration 009: Proposal & Milestone Budget Workbench + Client Portal 2.0 RPC
-- Date: 2026-12-21
-- ============================================================================

-- 1. Add structured proposal narrative & milestone budget columns to grant_applications
ALTER TABLE grant_applications
  ADD COLUMN IF NOT EXISTS proposal_draft JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS budget_items JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Upgrade Client Portal RPC to include latest Readiness Score & Actionable Gaps
CREATE OR REPLACE FUNCTION public.get_client_portal_by_token(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tok client_upload_tokens%ROWTYPE;
  v_reqs JSONB;
  v_case JSONB;
  v_apps JSONB;
  v_readiness JSONB;
BEGIN
  SELECT * INTO v_tok FROM client_upload_tokens WHERE token = p_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Invalid or unknown upload link.');
  END IF;
  IF v_tok.is_revoked THEN
    RETURN jsonb_build_object('valid', false, 'error', 'This upload link has been revoked by KIA-START UP CONSULT.');
  END IF;
  IF now() > v_tok.expires_at THEN
    RETURN jsonb_build_object('valid', false, 'error', 'This upload link has expired. Please contact your grant officer for a fresh link.');
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.is_mandatory DESC, r.created_at ASC), '[]'::jsonb)
  INTO v_reqs
  FROM case_doc_requirements r
  WHERE r.case_id = v_tok.case_id;

  SELECT jsonb_build_object(
    'caseNumber', c.case_number,
    'status', c.status,
    'nextActionDescription', c.next_action_description,
    'nextActionDueDate', c.next_action_due_date,
    'waitingReason', c.waiting_reason
  )
  INTO v_case
  FROM cases c
  WHERE c.id = v_tok.case_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', a.id,
    'applicationNumber', a.application_number,
    'grantTitle', a.grant_title,
    'funder', a.funder,
    'status', a.status,
    'funderDeadline', a.funder_deadline,
    'targetFundingAmount', a.target_funding_amount,
    'awardedAmount', a.awarded_amount
  ) ORDER BY a.created_at DESC), '[]'::jsonb)
  INTO v_apps
  FROM grant_applications a
  WHERE a.case_id = v_tok.case_id;

  SELECT jsonb_build_object(
    'totalScore', ra.total_score,
    'tier', ra.tier,
    'gaps', ra.gaps,
    'assessedAt', ra.assessed_at
  )
  INTO v_readiness
  FROM readiness_assessments ra
  WHERE ra.case_id = v_tok.case_id::text
  ORDER BY ra.assessed_at DESC
  LIMIT 1;

  RETURN jsonb_build_object(
    'valid', true,
    'tokenRecord', jsonb_build_object(
      'token', v_tok.token,
      'caseId', v_tok.case_id,
      'clientName', v_tok.client_name,
      'issuedByName', v_tok.issued_by_name,
      'expiresAt', v_tok.expires_at,
      'uploadUrl', v_tok.upload_url
    ),
    'requirements', v_reqs,
    'caseSummary', v_case,
    'applications', v_apps,
    'readinessAssessment', v_readiness
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_client_portal_by_token(TEXT) TO anon, authenticated;
