/**
 * @file HnText.tsx
 * The text of a Hacker News comment or text post. The HTML goes through
 * `parseHnHtml` and is rebuilt as React elements; it is never inserted as is.
 */
import { useMemo, type ReactNode } from 'react';
import { parseHnHtml, type HnNode } from '../../lib/hnHtml';
import { cn } from '../../lib/utils';

function render(nodes: HnNode[]): ReactNode {
    return nodes.map((node, i) => {
        switch (node.type) {
            case 'text':
                return node.text;
            case 'a':
                return (
                    <a key={i} href={node.href} target="_blank" rel="noopener noreferrer" className="text-accent-ink underline">
                        {render(node.children)}
                    </a>
                );
            case 'p':
                return <p key={i} className="mt-3 mb-0">{render(node.children)}</p>;
            case 'quote':
                // The accent bar sets it apart from the grey lines beside replies.
                return (
                    <blockquote key={i} className="mx-0 mt-3 mb-0 border-l-[3px] border-accent/50 pl-3 text-muted">
                        {render(node.children)}
                    </blockquote>
                );
            case 'ul':
                return <ul key={i} className="mt-3 mb-0 list-disc pl-5 marker:text-muted">{render(node.children)}</ul>;
            case 'ol':
                return <ol key={i} start={node.start} className="mt-3 mb-0 list-decimal pl-6 marker:text-muted">{render(node.children)}</ol>;
            case 'li':
                return <li key={i} className="mt-1 first:mt-0">{render(node.children)}</li>;
            case 'footnote':
                return <p key={i} className="mt-3 mb-0 text-sm text-muted">{render(node.children)}</p>;
            case 'i':
                return <i key={i}>{render(node.children)}</i>;
            case 'pre':
                // Code keeps its line breaks and scrolls sideways instead of wrapping.
                return (
                    <pre key={i} className="mt-3 mb-0 overflow-x-auto rounded-xl bg-raised p-3 text-[13px] [overflow-wrap:normal] dark:bg-chip">
                        {render(node.children)}
                    </pre>
                );
            case 'code':
                // Highlighted when it sits in a sentence; a block already has its own box.
                return (
                    <code key={i} className="rounded-md bg-line-strong px-1.5 py-0.5 font-mono text-[0.9em] in-[pre]:bg-transparent in-[pre]:p-0 in-[pre]:text-[1em]">
                        {render(node.children)}
                    </code>
                );
        }
    });
}

export function HnText({ html, className }: { html: string; className?: string }) {
    const nodes = useMemo(() => parseHnHtml(html), [html]);
    return (
        <div className={cn('max-w-[88ch] in-data-[width=full]:max-w-none text-base leading-[1.7] text-ink-soft [overflow-wrap:anywhere] [&>:first-child]:mt-0', className)}>
            {render(nodes)}
        </div>
    );
}
