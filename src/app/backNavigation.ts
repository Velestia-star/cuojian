/**
 * Android 系统返回（左右边缘滑动返回手势 / 返回键）的页面层级。
 * 每次返回先退回「上一级」，到题库首页后再返回才交给原生壳退出 App。
 * key 必须是 MainRoutes 里的完整 pathname；以后新增页面要同步补上父级。
 */
const PARENT_ROUTE: Readonly<Record<string, string>> = {
  '/new': '/',
  '/practice': '/',
  '/summary': '/',
  '/backup': '/',
  '/subjects': '/',
  '/settings': '/',
  '/settings/appearance': '/settings',
  '/settings/data': '/settings',
  '/settings/about': '/settings',
  '/settings/guide': '/settings',
  '/settings/update': '/settings/about',
  '/settings/licenses': '/settings/about',
};

/** 返回 null 表示当前已在题库首页，再返回就退出 App。 */
export function backTargetOf(pathname: string): string | null {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : pathname;
  if (normalized === '/') return null;
  return PARENT_ROUTE[normalized] ?? '/';
}

declare global {
  interface Window {
    /** 原生 MainActivity 收到系统返回时调用；返回 true 表示前端已退回上一级。 */
    __cuojianHandleBack?: () => boolean;
  }
}
