import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/types/profile';
import { CsvDownload } from '@/components/csv-download';
import { ManagerNavigation } from '@/components/manager-navigation';

type Receipt = { expense_date: string; amount_yen: number; category: string; purpose: string; status: string };
type Application = { title: string; profiles: { full_name: string; job_type: string } | null; expense_receipts: Receipt[] };

const statusText: Record<string, string> = { draft: '下書き', submitted: '経理確認待ち', accounting_approved: '最終承認待ち', final_approved: '振込待ち', settled: '精算済み', returned: '差戻し', rejected: '却下', correction_in_progress: '訂正中' };

export default async function Reports() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== 'string') redirect('/login');

  const { data: rawProfile } = await supabase.from('profiles').select('id,full_name,job_type,app_role,account_status').eq('id', userId).maybeSingle();
  const profile = rawProfile as Profile | null;
  if (!profile || profile.account_status !== 'active' || profile.app_role === 'employee') redirect('/dashboard');

  const { data: applicationData } = await supabase.from('expense_applications').select('title,profiles!expense_applications_applicant_id_fkey(full_name,job_type),expense_receipts(expense_date,amount_yen,category,purpose,status)').order('created_at', { ascending: false });
  const applications = (applicationData ?? []) as unknown as Application[];
  const rows = applications.flatMap((application) => application.expense_receipts.map((receipt) => ({ applicant: application.profiles?.full_name ?? '未設定', jobType: application.profiles?.job_type ?? '未設定', title: application.title, date: receipt.expense_date, category: receipt.category, purpose: receipt.purpose, amount: receipt.amount_yen, status: statusText[receipt.status] ?? receipt.status })));
  const activeRows = rows.filter((row) => row.status !== '却下');
  const settledRows = rows.filter((row) => row.status === '精算済み');
  const rejectedRows = rows.filter((row) => row.status === '却下');
  const categories = ['交通費', '備品', '印刷', '郵送', '会議室'].map((category) => ({ category, amount: activeRows.filter((row) => row.category === category).reduce((sum, row) => sum + row.amount, 0) }));

  return <main className="manager-shell manager-admin-shell">
    <ManagerNavigation profile={profile} active="reports" />
    <section className="manager-content manager-admin-content"><header className="manager-header"><div><p className="eyebrow">REPORTS & EXPORT</p><h1>集計・CSV出力</h1></div><div><Link href="/admin/applications">申請一覧へ</Link></div></header><div className="admin-content reports-content">
      <div className="page-title"><div><p>却下を除いた領収書を、分類別・精算状況別に集計します。</p></div></div>
      <section className="summary-grid" aria-label="集計の概要">
        <article className="summary-card total"><p>対象金額</p><strong>¥{activeRows.reduce((sum, row) => sum + row.amount, 0).toLocaleString('ja-JP')}</strong><span>{activeRows.length}件</span></article>
        <article className="summary-card submitted"><p>精算済み</p><strong>¥{settledRows.reduce((sum, row) => sum + row.amount, 0).toLocaleString('ja-JP')}</strong><span>{settledRows.length}件</span></article>
        <article className="summary-card draft"><p>却下</p><strong>¥{rejectedRows.reduce((sum, row) => sum + row.amount, 0).toLocaleString('ja-JP')}</strong><span>{rejectedRows.length}件</span></article>
      </section>
      <section className="receipt-list"><div className="section-heading"><div><h2>経費分類別</h2><p>CSVには申請者・用途・状態を含みます。</p></div><CsvDownload rows={rows} /></div>{categories.map((item) => <div className="receipt-card" key={item.category}><div className="receipt-number">¥</div><div className="receipt-information"><b>{item.category}</b><small>却下を除く合計</small></div><strong>¥{item.amount.toLocaleString('ja-JP')}</strong></div>)}</section>
    </div></section>
  </main>;
}
