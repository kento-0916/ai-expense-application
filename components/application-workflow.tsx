type ReceiptStatus = { status: string };

type ApplicationWorkflowProps = {
  receipts: ReceiptStatus[];
};

const workflowSteps = [
  ['申請', '社員が申請を提出'],
  ['承認', '経理・社長が確認'],
  ['振込待ち', '振込処理を待機'],
  ['完了', '振込完了（精算済み）'],
] as const;

function workflowState(receipts: ReceiptStatus[]) {
  const statuses = receipts.map((receipt) => receipt.status);
  const allSettled = statuses.length > 0 && statuses.every((status) => status === 'settled');

  if (allSettled) return { current: 4, note: 'すべての領収書で振込が完了しました。' };
  if (statuses.some((status) => status === 'final_approved')) return { current: 3, note: '最終承認済みです。経理担当または社長が振込完了にできます。' };
  if (statuses.some((status) => ['accounting_approved', 'settled'].includes(status))) return { current: 2, note: '経理承認済みです。社長の最終承認を待っています。' };
  if (statuses.some((status) => status === 'submitted')) return { current: 1, note: '申請を受け付けました。経理担当の確認を待っています。' };
  if (statuses.some((status) => status === 'returned')) return { current: 1, note: '差戻しがあります。修正後に再提出してください。' };
  if (statuses.some((status) => status === 'rejected')) return { current: 1, note: '却下された領収書があります。詳細と理由を確認してください。' };
  return { current: 1, note: '申請を作成中です。提出すると承認フローが始まります。' };
}

export function ApplicationWorkflow({ receipts }: ApplicationWorkflowProps) {
  const { current, note } = workflowState(receipts);

  return <section className="application-workflow" aria-label="申請の進捗">
    <div className="application-workflow-heading"><b>申請の進捗</b><p>{note}</p></div>
    <ol>
      {workflowSteps.map(([label, description], index) => {
        const step = index + 1;
        const state = step < current ? 'done' : step === current ? 'current' : '';
        return <li className={state} key={label}>
          <span aria-hidden>{step < current ? '✓' : step}</span>
          <div><b>{label}</b><small>{description}</small></div>
        </li>;
      })}
    </ol>
  </section>;
}
