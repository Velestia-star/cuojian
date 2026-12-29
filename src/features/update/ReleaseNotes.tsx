import type { ReactNode } from 'react';

// GitHub Release 的更新说明是 Markdown。这里只渲染几种必要结构（标题 / 列表 / 粗体 /
// 行内代码 / 链接），全程 React 节点，不用 dangerouslySetInnerHTML，也不把原始 HTML 交给浏览器。

const INLINE_PATTERN = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))/g;

function inlineNodes(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  INLINE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    if (token.startsWith('**')) {
      nodes.push(<strong key={`b${key}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`')) {
      nodes.push(<code key={`c${key}`}>{token.slice(1, -1)}</code>);
    } else {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (link) {
        nodes.push(
          <a key={`a${key}`} href={link[2]} target="_blank" rel="noreferrer noopener">
            {link[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = match.index + token.length;
    key += 1;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

type Block =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'ul' | 'ol'; items: string[] };

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const paragraphLines: string[] = [];
  let currentList: { type: 'ul' | 'ol'; items: string[] } | null = null;

  const flushParagraph = (): void => {
    if (paragraphLines.length === 0) return;
    blocks.push({ type: 'paragraph', text: paragraphLines.join('\n') });
    paragraphLines.length = 0;
  };

  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line === '') {
      flushParagraph();
      currentList = null;
      continue;
    }

    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      currentList = null;
      blocks.push({ type: 'heading', text: heading[1].trim() });
      continue;
    }

    const unordered = /^[-*+]\s+(.+)$/.exec(line);
    const ordered = /^\d+[.)]\s+(.+)$/.exec(line);
    const kind: 'ul' | 'ol' | null = unordered ? 'ul' : ordered ? 'ol' : null;
    if (kind) {
      flushParagraph();
      const item = (unordered?.[1] ?? ordered?.[1] ?? '').trim();
      if (currentList && currentList.type === kind) {
        currentList.items.push(item);
      } else {
        currentList = { type: kind, items: [item] };
        blocks.push(currentList);
      }
      continue;
    }

    currentList = null;
    paragraphLines.push(line);
  }
  flushParagraph();
  return blocks;
}

export function ReleaseNotes({ text, className }: { text: string; className?: string }) {
  const blocks = parseBlocks(text);
  return (
    <div className={className}>
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          return <h4 key={`h${index}`}>{inlineNodes(block.text)}</h4>;
        }
        if (block.type === 'paragraph') {
          return <p key={`p${index}`}>{inlineNodes(block.text)}</p>;
        }
        if (block.type === 'ul') {
          return (
            <ul key={`u${index}`}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{inlineNodes(item)}</li>
              ))}
            </ul>
          );
        }
        return (
          <ol key={`o${index}`}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{inlineNodes(item)}</li>
            ))}
          </ol>
        );
      })}
    </div>
  );
}
