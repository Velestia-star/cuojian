import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import styles from './PickerPopover.module.css';

interface Position {
  left: number;
  top: number;
  width: number;
  minWidth: number;
  maxHeight: number;
}

interface Props {
  open: boolean;
  /** 触发按钮：用于锚定弹层、判断「外部点击」以及计算可用空间 */
  triggerRef: RefObject<HTMLElement>;
  /** 外部点击 / 遮罩点击时调用（调用方自己决定是否把焦点还给触发器） */
  onClose: () => void;
  panelId?: string;
  panelRole?: string;
  panelLabel?: string;
  children: ReactNode;
}

/** 视口四周至少留 8px，弹层不贴边 */
const VIEWPORT_MARGIN = 8;
/** 触发器与弹层之间的间隙 */
const TRIGGER_GAP = 6;
/** 桌面端弹层最小宽度 */
const MIN_WIDTH = 240;
/** 触发器下方至少保留这么高再开始贴底，避免弹层被视口裁掉 */
const MIN_HEIGHT = 140;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * 学科 / 星数选择器共用的弹层底座：
 * - createPortal 到 document.body，外层补 .classicRoot，让 classic 的 CSS 变量在 portal 里仍然生效；
 * - 桌面端按触发器 getBoundingClientRect 定位（fixed），左右夹在视口内、宽度不超视口，maxHeight 不超视口底部；
 * - 窗口 resize / 页面 scroll 时重算位置（弹层内部列表自身的滚动不算）；
 * - document mousedown 判定点在面板与触发器之外（含移动端遮罩）就关闭；
 * - 手机断点（≤560px）的位置与底部抽屉形态全部交给 CSS @media 覆盖。
 */
export function PickerPopover({
  open,
  triggerRef,
  onClose,
  panelId,
  panelRole,
  panelLabel,
  children,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [position, setPosition] = useState<Position | null>(null);

  const reposition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const availableWidth = Math.max(120, vw - VIEWPORT_MARGIN * 2);
    const minWidth = Math.min(MIN_WIDTH, availableWidth);
    const width = Math.min(Math.max(rect.width, minWidth), availableWidth);
    const left = clamp(rect.left, VIEWPORT_MARGIN, vw - VIEWPORT_MARGIN - width);
    const top = Math.min(rect.bottom + TRIGGER_GAP, Math.max(VIEWPORT_MARGIN, vh - MIN_HEIGHT - VIEWPORT_MARGIN));
    const maxHeight = Math.max(MIN_HEIGHT, vh - top - VIEWPORT_MARGIN);
    setPosition({ left, top, width, minWidth, maxHeight });
  }, [triggerRef]);

  // 打开后、首次绘制前就量好位置（useLayoutEffect 避免先在左上角闪一下）
  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    reposition();
  }, [open, reposition]);

  useEffect(() => {
    if (!open) return;
    const onResize = (): void => reposition();
    const onScroll = (event: Event): void => {
      const panel = panelRef.current;
      const target = event.target;
      // 列表内部滚动不需要重算弹层位置
      if (panel && target instanceof Node && panel.contains(target)) return;
      reposition();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, reposition]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      onCloseRef.current();
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open, triggerRef]);

  if (!open) return null;

  // 首次 commit 时 position 还是 null：不隐藏面板（CSS 里有一组兜底坐标，useLayoutEffect 会在绘制前
  // 同步算好并重渲染），否则浏览器里 focus() 打在 visibility:hidden 的元素上会失败，键盘就绪状态丢焦点。
  const style: CSSProperties | undefined =
    position === null
      ? undefined
      : ({
          '--picker-left': `${position.left}px`,
          '--picker-top': `${position.top}px`,
          '--picker-width': `${position.width}px`,
          '--picker-min-width': `${position.minWidth}px`,
          '--picker-max-height': `${position.maxHeight}px`,
        } as CSSProperties);

  return createPortal(
    <div className={`classicRoot ${styles.portalRoot}`}>
      <div className={styles.backdrop} aria-hidden="true" />
      <div
        ref={panelRef}
        id={panelId}
        className={styles.panel}
        style={style}
        role={panelRole ?? 'presentation'}
        aria-label={panelLabel}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
