import Link from 'next/link';
import type { Profile } from '@/types/profile';
import { signOut } from '@/app/dashboard/actions';

type ManagerSection = 'new' | 'applications' | 'approvals' | 'account-requests' | 'reports';

export function ManagerNavigation({ profile, active, pendingRequests = 0 }: { profile: Profile; active: ManagerSection; pendingRequests?: number }) {
  const roleName = profile.app_role === 'president' ? '社長' : '経理担当';

  return <aside className="manager-nav">
    <Link className="manager-brand" href="/admin/applications"><span aria-hidden>▣</span> 管理者</Link>
    <nav aria-label="管理者メニュー">
      <Link className={`manager-nav-link ${active === 'new' ? 'active' : ''}`} href="/applications/new"><span aria-hidden>▧</span>経費申請</Link>
      <Link className={`manager-nav-link ${active === 'applications' ? 'active' : ''}`} href="/admin/applications"><span aria-hidden>☷</span>申請一覧</Link>
      <Link className={`manager-nav-link ${active === 'approvals' ? 'active' : ''}`} href="/admin/approvals"><span aria-hidden>☑</span>承認管理</Link>
      <Link className={`manager-nav-link ${active === 'account-requests' ? 'active' : ''}`} href="/admin/account-requests"><span aria-hidden>◷</span>ログイン申請{pendingRequests > 0 ? <em>{pendingRequests}</em> : null}</Link>
      <Link className={`manager-nav-link ${active === 'reports' ? 'active' : ''}`} href="/admin/reports"><span aria-hidden>▥</span>集計</Link>
    </nav>
    <div className="manager-user"><span>{profile.full_name.slice(0, 1)}</span><div><b>{profile.full_name}</b><small>{roleName}</small></div><form action={signOut}><button title="ログアウト" aria-label="ログアウト">↪</button></form></div>
  </aside>;
}
