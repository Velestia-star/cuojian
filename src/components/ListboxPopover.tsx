import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import styles from './ListboxPopover.module.css';

/** 面板与视口边缘至少留出的距离（左右上下同值）。 */
const EDGE = 8;
/** 触发器与面板之间的缝。 */
const GAP = 6;
/** 面板首选最小宽度：触发器比这窄时也保持可读。 */
const MIN_WIDTH = 240;
/** 下方放不下时至少还愿意保留的高度；再小就改放上方。 */
const MIN_SPACE = 160;
/** 面板首选最大高度：长列表在列表区内部滚动，不把整块弹层拉得过长。 */
const PREFERRED_MAX_HEIGHT = 440;

interface Props {
  /** 触发按钮：既是定位锚点，也是「外部点击」判断的一部分。 */
  anchorRef: RefObject<HTMLElement | null>;
  /** 点击面板与触发器之外、或点击移动端遮罩时调用。 */
  onClose: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  className?: string;
  panelId?: string;
  panelRole?: string;
  panelLabel?: string;
  children: ReactNode;
}

interface PanelStyle extends CSSProperties {
  left: number;
  top: number;
  width: number;
  minWidth: number;
  maxHeight: number;
}

function computePanelStyle(anchor: HTMLElement): PanelStyle {
  const rect = anchor.getBoundingClientRect();
  const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
  const availableWidth = Math.max(0, viewportWidth - EDGE * 2);
  const width = Math.min(Math.max(rect.width, MIN_WIDTH), Math.max(1, availableWidth));
  // 夹在 [8, 视口宽 - 8 - 面板宽]：两侧都至少留 8px，不超出视口
  const left = Math.min(Math.max(EDGE, rect.left), Math.max(EDGE, viewportWidth - EDGE - width));
  const belowTop = rect.bottom + GAP;
  const belowSpace = viewportHeight - belowTop - EDGE;
  const aboveSpace = rect.top - GAP - EDGE;
  const bottomTop = Math.max(EDGE, belowTop);
  const bottomSpace = Math.max(0, viewportHeight - EDGE - bottomTop);
  const aboveTop = Math.max(EDGE, rect.top - GAP);
  const aboveRoom = Math.max(0, Math.min(aboveTop - EDGE, PREFERRED_MAX_HEIGHT));

  if (belowSpace >= MIN_SPACE || belowSpace >= aboveSpace) {
    // 下方优先；maxHeight 严格取「top 到视口底再留 8px」的剩余空间，底部绝不超出视口
    return {
      left,
      top: bottomTop,
      width,
      minWidth: width,
      maxHeight: Math.max(0, Math.min(bottomSpace, PREFERRED_MAX_HEIGHT)),
    };
  }
  // 下方实在不够：改放触发器上方，用 translateY(-100%) 让面板底边贴着触发器
  return {
    left,
    top: aboveTop,
    width,
    minWidth: width,
    maxHeight: aboveRoom,
    transform: 'translateY(-100%)',
  };
}

function samePanelStyle(a: PanelStyle | null, b: PanelStyle): boolean {
  return (
    a !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.minWidth === b.minWidth &&
    a.maxHeight === b.maxHeight &&
    a.transform === b.transform
  );
}

/**
 * 通用 listbox 弹层：
 * - 用 createPortal 挂到 document.body，避免被页面里的 backdrop-filter / overflow 裁剪；
 * - 桌面端按触发器 getBoundingClientRect() 固定在触发器附近，并夹在视口内（左右至少 8px、
 *   底部不超出视口，列表区内部滚动）；
 * - ≤620px 由 CSS 媒体查询改写成底部抽屉（内联尺寸在媒体查询里用 !important 覆盖）；
 * - document mousedown 命中面板与触发器之外、或点遮罩时关闭；resize / scroll 时重算位置。
 */
export function ListboxPopover({
  anchorRef,
  onClose,
  onKeyDown,
  className,
  panelId,
  panelRole,
  panelLabel,
  children,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelStyle, setPanelStyle] = useState<PanelStyle | null>(() => {
    const anchor = anchorRef.current;
    return anchor === null ? null : computePanelStyle(anchor);
  });

  const reposition = useCallback(() => {
    const anchor = anchorRef.current;
    if (anchor === null) return;
    const next = computePanelStyle(anchor);
    // 列表内部滚动也会触发 capture 的 scroll：位置没变时不制造新对象，避免无意义重渲染
    setPanelStyle((prev) => (samePanelStyle(prev, next) ? prev : next));
  }, [anchorRef]);

  useLayoutEffect(() => {
    reposition();
    window.addEventListener('resize', reposition);
    // capture：页面滚动和列表自身滚动都能听到；捕获阶段不依赖 scroll 是否冒泡
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [reposition]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [anchorRef, onClose]);

  return createPortal(
    <div className={styles.layer}>
      <div className={styles.overlay} aria-hidden="true" onClick={onClose} />
      <div
        ref={panelRef}
        id={panelId}
        role={panelRole}
        aria-label={panelLabel}
        className={`${styles.panel} ${className ?? ''}`}
        style={panelStyle ?? undefined}
        onKeyDown={onKeyDown}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
