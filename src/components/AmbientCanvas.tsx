import styles from './AmbientCanvas.module.css';

/**
 * 莫奈晨光：三团低饱和色球在纸张背后缓慢呼吸。
 * 左上角色球使用当前配色的 --accent（D48），其余两团保持原有纸笺环境色。
 * 纯 CSS 渲染，fixed + pointer-events:none，不参与任何交互与布局。
 */
export function AmbientCanvas() {
  return (
    <div className={styles.canvas} aria-hidden="true">
      <span className={`${styles.blob} ${styles.accent}`} />
      <span className={`${styles.blob} ${styles.sage}`} />
      <span className={`${styles.blob} ${styles.amber}`} />
      <span className={styles.grain} />
    </div>
  );
}
