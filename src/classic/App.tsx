import { MainRoutes } from '../app/MainRoutes';

/**
 * 原生界面：与纸笺共用同一套页面树、路由与功能（含题目互传），
 * 只用 .classicRoot 的绿松石色板区分视觉；切换界面不会丢状态或迁移数据。
 */
export function ClassicApp() {
  return (
    <div className="classicRoot">
      <MainRoutes />
    </div>
  );
}
