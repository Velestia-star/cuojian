import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { backTargetOf } from './backNavigation';

/**
 * 把页面层级的返回逻辑挂给 Android 原生壳：
 * MainActivity 拦截系统返回（左右边缘滑动 / 返回键）后调用 window.__cuojianHandleBack，
 * 前端退回上一级并返回 true；在题库首页返回 false，由原生结束 Activity 退出 App。
 * 挂在 Router 内，所有页面共用同一套行为；界面已统一为纸笺（D41）。
 */
export function BackButtonBridge() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleBack = (): boolean => {
      const target = backTargetOf(pathname);
      if (target === null) return false;
      navigate(target, { replace: true });
      return true;
    };
    window.__cuojianHandleBack = handleBack;
    return () => {
      if (window.__cuojianHandleBack === handleBack) delete window.__cuojianHandleBack;
    };
  }, [pathname, navigate]);

  return null;
}
