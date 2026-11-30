'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { Profile } from '@/types/profile';
import { signOut } from '@/app/dashboard/actions';
import { deleteDraft, submitApplication } from '@/app/applications/new/actions';

type Receipt = { id: string; amount_yen: number; expense_date: string; category: string; purpose: string; status: string };
type Application = { id: string; title: string; status: string; created_at: string; expense_receipts: Receipt[] };
type StatusFilter = 'all' | 'approved' | 'returned' | 'settled';

const receiptStatus = (receipts: Receipt[]) => {
  const statuses = receipts.map((receipt) => receipt.status);
  if (statuses.includes('returned')) return { label: '差戻し', tone: 'returned' };
  if (statuses.includes('rejected')) return { label: '却下', tone: 'rejected' };
  if (statuses.includes('settled')) return { label: '精算済み', tone: 'settled' };
  if (statuses.includes('final_approved') || statuses.includes('accounting_approved')) return { label: '承認済み', tone: 'final_approved' };
  if (statuses.includes('submitted')) return { label: '確認中', tone: 'submitted' };
  return { label: '下書き', tone: 'draft' };
};

const formatDate = (value: string) => new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));

const matchesFilter = (application: Application, filter: StatusFilter) => {
  if (filter === 'all') return true;
  const statuses = application.expense_receipts.map((receipt) => receipt.status);
  if (filter === 'approved') return statuses.some((status) => ['accounting_approved', 'final_approved'].includes(status));
  return statuses.includes(filter);
};

const filterLabel: Record<StatusFilter, string> = { all: 'すべて', approved: '承認済み', returned: '差戻し', settled: '精算済み' };

export function EmployeeDashboard({ profile, applications }: { profile: Profile; applications: Application[] }) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(applications[0]?.id ?? null);
  const allReceipts = applications.flatMap((application) => application.expense_receipts);
  const approved = allReceipts.filter((receipt) => ['accounting_approved', 'final_approved'].includes(receipt.status)).length;
  const returned = allReceipts.filter((receipt) => receipt.status === 'returned').length;
  const settled = allReceipts.filter((receipt) => receipt.status === 'settled').length;
  const filteredApplications = useMemo(() => applications.filter((application) => matchesFilter(application, filter)), [applications, filter]);
  const selected = filteredApplications.find((application) => application.id === selectedId) ?? filteredApplications[0];
  const selectedTotal = selected?.expense_receipts.reduce((total, receipt) => total + receipt.amount_yen, 0) ?? 0;
  const selectedStatus = selected ? receiptStatus(selected.expense_receipts) : null;
  const selectedCategories = selected ? [...new Set(selected.expense_receipts.map((receipt) => receipt.category))].join('・') : '';
  const allSettled = selected?.expense_receipts.length ? selected.expense_receipts.every((receipt) => receipt.status === 'settled') : false;
  const hasApproved = selected?.expense_receipts.some((receipt) => ['accounting_approved', 'final_approved', 'settled'].includes(receipt.status)) ?? false;

  function selectFilter(next: StatusFilter) {
    setFilter((current) => current === next ? 'all' : next);
    setSelectedId(null);
  }

  const guidance = !selected ? null
    : selectedStatus?.tone === 'returned' ? '差戻しされた領収書があります。詳細を開いて内容を修正し、再提出してください。'
      : selected.status === 'draft' ? '下書きです。内容を確認して、一覧の「提出」から申請を送信できます。'
        : allSettled ? 'すべての領収書が精算済みです。支払い状況の確認は詳細画面から行えます。'
          : hasApproved ? '承認済みです。経理処理・振込の完了をお待ちください。'
            : '経理担当が確認中です。変更が必要な場合は通知でお知らせします。';

  return <main className="employee-shell">
    <aside className="employee-nav">
      <Link className="employee-brand" href="/dashboard">経費申請</Link>
      <nav aria-label="社員用メニュー"><Link className="employee-nav-link" href={selected ? `/applications/${selected.id}` : '/applications/new'}><span aria-hidden>▧</span>経費申請</Link><Link className="employee-nav-link active" href="/dashboard#my-applications"><span aria-hidden>☷</span>自分の申請</Link></nav>
      <div className="employee-user"><span>{profile.full_name.slice(0, 1)}</span><div><b>{profile.full_name}</b><small>社員</small></div><form action={signOut}><button aria-label="ログアウト" title="ログアウト">↪</button></form></div>
    </aside>
    <section className="employee-content">
      <header className="employee-header"><div><p className="eyebrow">MY EXPENSES</p><h1>経費申請</h1></div><Link className="primary employee-new-button" href="/applications/new"><span aria-hidden>＋</span> 新しい申請</Link></header>
      <div className="employee-layout">
        <section className="employee-list-panel" id="my-applications">
          <div className="employee-panel-heading"><div><h2>自分の申請</h2><p>申請を選ぶと、右側で進捗と領収書を確認できます。</p></div><span>{filteredApplications.length}件</span></div>
          <div className="employee-status-grid" aria-label="申請状況で絞り込み">
            <button type="button" className={`employee-status approved ${filter === 'approved' ? 'is-selected' : ''}`} aria-pressed={filter === 'approved'} onClick={() => selectFilter('approved')}><p>承認済み</p><strong>✓ {approved}<small>件</small></strong><span>クリックで絞り込み</span></button>
            <button type="button" className={`employee-status returned ${filter === 'returned' ? 'is-selected' : ''}`} aria-pressed={filter === 'returned'} onClick={() => selectFilter('returned')}><p>差戻し</p><strong>↶ {returned}<small>件</small></strong><span>クリックで絞り込み</span></button>
            <button type="button" className={`employee-status settled ${filter === 'settled' ? 'is-selected' : ''}`} aria-pressed={filter === 'settled'} onClick={() => selectFilter('settled')}><p>精算済み</p><strong>▤ {settled}<small>件</small></strong><span>クリックで絞り込み</span></button>
          </div>
          {filter !== 'all' && <div className="employee-filter-result"><span>「{filterLabel[filter]}」を表示中</span><button type="button" onClick={() => selectFilter(filter)}>すべて表示</button></div>}
          {filteredApplications.length ? <div className="employee-table" role="list">
            <div className="employee-table-head"><span>申請番号</span><span>申請日</span><span>内容</span><span>金額</span><span>ステータス</span></div>
            {filteredApplications.map((application) => {
              const originalIndex = applications.findIndex((item) => item.id === application.id);
              const total = application.expense_receipts.reduce((sum, receipt) => sum + receipt.amount_yen, 0);
              const status = receiptStatus(application.expense_receipts);
              const isSelected = application.id === selected?.id;
              return <article className={`employee-table-row ${application.status === 'draft' ? 'has-actions' : ''} ${isSelected ? 'is-selected' : ''}`} key={application.id} role="listitem"><button type="button" className="employee-table-select" aria-pressed={isSelected} onClick={() => setSelectedId(application.id)}><b>申請-{String(originalIndex + 1).padStart(3, '0')}</b><span>{formatDate(application.created_at)}</span><span>{application.title}</span><strong>¥{total.toLocaleString('ja-JP')}</strong><i className={`status-pill ${status.tone}`}>{status.label}</i></button>{application.status === 'draft' ? <div className="employee-row-actions"><span>下書きは提出前に削除できます</span><form action={submitApplication}><input type="hidden" name="application_id" value={application.id} /><button type="submit">提出</button></form><form action={deleteDraft}><input type="hidden" name="application_id" value={application.id} /><button className="remove" type="submit" aria-label={`${application.title}を削除`}>削除</button></form></div> : null}</article>;
            })}
          </div> : <div className="employee-empty"><b>該当する申請はありません</b><p>別のステータスを選ぶか、すべての申請を表示してください。</p><button type="button" className="secondary" onClick={() => setFilter('all')}>すべて表示</button></div>}
        </section>
        <section className="employee-detail-panel" aria-live="polite">
          {selected ? <><div className="employee-detail-heading"><div><p className="eyebrow">APPLICATION DETAIL</p><h2>申請-{String(applications.findIndex((item) => item.id === selected.id) + 1).padStart(3, '0')}</h2></div><span className={`status-pill ${selectedStatus?.tone}`}>{selectedStatus?.label}</span></div><div className="employee-detail-summary"><div><p>申請日　 {formatDate(selected.created_at)}</p><p>内容　　{selected.title}</p></div><strong><small>合計金額</small>¥{selectedTotal.toLocaleString('ja-JP')}</strong></div><div className="employee-progress" aria-label="申請の進捗"><span className="done">✓<small>申請</small></span><i className="done" /><span className={hasApproved ? 'done' : ''}>✓<small>承認済み</small></span><i className={allSettled ? 'done' : ''} /><span className={allSettled ? 'done' : ''}>✓<small>精算済み</small></span></div><section className="employee-status-guide"><b>現在の状況</b><p>{guidance}</p><Link href={`/applications/${selected.id}`}>申請の詳細を開く</Link></section><div className="employee-detail-facts"><div><span>領収書</span><b>{selected.expense_receipts.length}件</b></div><div><span>経費分類</span><b>{selectedCategories || '未設定'}</b></div></div><h3>領収書（{selected.expense_receipts.length}件）</h3><div className="employee-receipts">{selected.expense_receipts.map((receipt, index) => { const status = receiptStatus([receipt]); return <Link href={`/applications/${selected.id}`} key={receipt.id}><span>領収書<br />{String(index + 1).padStart(2, '0')}</span><div><b>{receipt.category}</b><p>{formatDate(receipt.expense_date)}　¥{receipt.amount_yen.toLocaleString('ja-JP')}</p></div><i className={`status-pill ${status.tone}`}>{status.label}</i></Link>; })}</div></> : <div className="employee-detail-empty"><h2>申請の詳細</h2><p>左側の申請を選ぶと、進捗と領収書がここに表示されます。</p><Link className="primary" href="/applications/new">＋ 新しい申請</Link></div>}
        </section>
      </div>
    </section>
  </main>;
}
