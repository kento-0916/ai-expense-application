-- Phase 8: both accounting and the president may mark a final-approved receipt as paid.

create or replace function public.transition_receipt_status(
  p_receipt_id uuid,
  p_action text,
  p_reason text default null
)
returns public.expense_receipts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_role text;
  v_receipt public.expense_receipts;
  v_applicant_id uuid;
  v_from_status text;
  v_next_status text;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if v_actor_id is null then raise exception '認証が必要です'; end if;
  select app_role into v_actor_role from public.profiles where id = v_actor_id and account_status = 'active';
  if v_actor_role is null then raise exception 'このアカウントは業務操作できません'; end if;
  select * into v_receipt from public.expense_receipts where id = p_receipt_id for update;
  if not found then raise exception '領収書が見つかりません'; end if;
  select applicant_id into v_applicant_id from public.expense_applications where id = v_receipt.application_id;
  v_from_status := v_receipt.status;
  if p_action in ('return', 'reject') and v_reason is null then raise exception '差戻し・却下には理由が必要です'; end if;

  case p_action
    when 'submit' then
      if v_actor_id <> v_applicant_id or v_receipt.status not in ('draft', 'returned') then raise exception 'この領収書は提出できません'; end if;
      v_next_status := 'submitted';
    when 'accounting_approve' then
      if v_actor_role <> 'accounting' or v_receipt.status <> 'submitted' then raise exception '経理一次承認の対象ではありません'; end if;
      v_next_status := 'accounting_approved';
    when 'final_approve' then
      if v_actor_role <> 'president' or v_receipt.status <> 'accounting_approved' then raise exception '最終承認の対象ではありません'; end if;
      v_next_status := 'final_approved';
    when 'settle' then
      if v_actor_role not in ('accounting', 'president') or v_receipt.status <> 'final_approved' then raise exception '振込完了にできる対象ではありません'; end if;
      v_next_status := 'settled';
    when 'return' then
      if not ((v_actor_role = 'accounting' and v_receipt.status = 'submitted') or (v_actor_role = 'president' and v_receipt.status = 'accounting_approved')) then raise exception '差戻しの対象ではありません'; end if;
      v_next_status := 'returned';
    when 'reject' then
      if not ((v_actor_role = 'accounting' and v_receipt.status = 'submitted') or (v_actor_role = 'president' and v_receipt.status = 'accounting_approved')) then raise exception '却下の対象ではありません'; end if;
      v_next_status := 'rejected';
    else raise exception '不正な処理です';
  end case;

  update public.expense_receipts set status = v_next_status, submitted_at = case when v_next_status = 'submitted' then now() else submitted_at end, accounting_approved_at = case when v_next_status = 'accounting_approved' then now() else accounting_approved_at end, final_approved_at = case when v_next_status = 'final_approved' then now() else final_approved_at end, settled_at = case when v_next_status = 'settled' then now() else settled_at end, returned_at = case when v_next_status = 'returned' then now() else returned_at end, rejected_at = case when v_next_status = 'rejected' then now() else rejected_at end, updated_at = now() where id = v_receipt.id returning * into v_receipt;
  if v_next_status = 'submitted' then update public.expense_applications set status = 'submitted', submitted_at = coalesce(submitted_at, now()), updated_at = now() where id = v_receipt.application_id; end if;
  insert into public.receipt_workflow_events (receipt_id, actor_id, action, from_status, to_status, reason) values (v_receipt.id, v_actor_id, case v_next_status when 'submitted' then 'submitted' when 'accounting_approved' then 'accounting_approved' when 'final_approved' then 'final_approved' when 'returned' then 'returned' when 'rejected' then 'rejected' when 'settled' then 'settled' end, v_from_status, v_next_status, v_reason);
  return v_receipt;
end;
$$;
