// 把文本存成本机文件。数据不出本机，所以走 Blob + 临时 objectURL，
// 不经过任何服务器（应用唯一允许的联网是检查更新，R14）；file:// 和 Pages 子路径下都能用。

export const JSON_MIME = 'application/json';
export const CSV_MIME = 'text/csv;charset=utf-8';

export function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // 立刻 revoke 在部分浏览器里会把还没开始的下载掐掉，挪到下一轮事件循环
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
