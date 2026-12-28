import React, { memo, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy } from 'lucide-react';

/**
 * Ensures incomplete code fences during streaming render cleanly
 * without breaking surrounding Markdown or causing layout flicker.
 */
export function normalizeStreamingMarkdown(raw = '', isStreaming = false) {
  const text = String(raw || '');
  if (!isStreaming) return text;
  const fenceMatches = text.match(/```/g);
  if (fenceMatches && fenceMatches.length % 2 === 1) {
    return `${text}\n\`\`\``;
  }
  return text;
}

export function isSafeMarkdownHref(href = '') {
  const trimmed = String(href || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return /^(https?:|mailto:)/i.test(trimmed);
}

function extractNodeText(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (node && typeof node === 'object' && node.props?.children) {
    return extractNodeText(node.props.children);
  }
  return '';
}

function CodeBlockPre({ children }) {
  const [copied, setCopied] = useState(false);

  const codeChild = React.Children.toArray(children).find(
    (child) => React.isValidElement(child)
  );
  const className = codeChild?.props?.className || '';
  const langMatch = String(className).match(/language-([a-zA-Z0-9_-]+)/);
  const langLabel = langMatch ? langMatch[1] : 'code';
  const rawCode = extractNodeText(codeChild || children).replace(/\n$/, '');

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(rawCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="ts-ai-code-block">
      <div className="ts-ai-code-header">
        <span>{langLabel}</span>
        <button
          type="button"
          className="ts-ai-code-copy"
          onClick={handleCopyCode}
          aria-label={`Copy ${langLabel} code`}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre>{children}</pre>
    </div>
  );
}

export const AiMarkdownMessage = memo(function AiMarkdownMessage({
  content = '',
  isStreaming = false,
}) {
  const renderedSource = useMemo(
    () => normalizeStreamingMarkdown(content, isStreaming),
    [content, isStreaming]
  );

  const components = useMemo(
    () => ({
      table: ({ node: _node, children, ...props }) => (
        <div className="ts-ai-table-wrap">
          <table {...props}>{children}</table>
        </div>
      ),
      pre: ({ node: _node, children }) => <CodeBlockPre>{children}</CodeBlockPre>,
      code: ({ node: _node, className, children, ...props }) => {
        const isBlock = Boolean(className && /language-|hljs/.test(className));
        if (isBlock) {
          return (
            <code className={className} {...props}>
              {children}
            </code>
          );
        }
        return (
          <code className="ts-ai-inline-code" {...props}>
            {children}
          </code>
        );
      },
      a: ({ node: _node, href, children, ...props }) => {
        if (!isSafeMarkdownHref(href)) {
          return <span>{children}</span>;
        }
        const isExternal = /^https?:/i.test(href || '');
        return (
          <a
            href={href}
            {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            {...props}
          >
            {children}
          </a>
        );
      },
    }),
    []
  );

  return (
    <div className="ts-ai-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={components}
      >
        {renderedSource}
      </ReactMarkdown>
    </div>
  );
});
