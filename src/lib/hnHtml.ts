/**
 * @file hnHtml.ts
 * Turns the HTML of a Hacker News comment into a small tree that is safe to render.
 * Comments are written by strangers, so the HTML is never inserted into the page:
 * only the tags below survive, without attributes, and anything else is reduced to
 * its text. Quotes and footnotes, which Hacker News has no markup for, are told
 * apart by how a paragraph starts.
 */
import { webUrl } from './format';

export type HnNode =
    | { type: 'text'; text: string }
    | { type: 'p' | 'quote' | 'footnote' | 'i' | 'pre' | 'code'; children: HnNode[] }
    | { type: 'a'; href: string; children: HnNode[] };

/** Elements whose content isn't meant to be read. */
const DROPPED = new Set(['script', 'style']);

function toNodes(parent: Node): HnNode[] {
    return Array.from(parent.childNodes).flatMap((node): HnNode[] => {
        if (node.nodeType === Node.TEXT_NODE) return [{ type: 'text', text: node.textContent ?? '' }];
        if (!(node instanceof Element)) return [];

        const tag = node.localName;
        if (DROPPED.has(tag)) return [];
        const children = toNodes(node);
        if (tag === 'p' || tag === 'i' || tag === 'pre' || tag === 'code') return [{ type: tag, children }];
        if (tag === 'a') {
            const href = webUrl(node.getAttribute('href'));
            if (href) return [{ type: 'a', href, children }];
        }
        return children;
    });
}

/** The first text a paragraph shows, looking inside italics. */
function openingText(nodes: HnNode[]): Extract<HnNode, { type: 'text' }> | undefined {
    for (const node of nodes) {
        if (node.type === 'text') {
            if (node.text.trim()) return node;
        } else {
            return node.type === 'i' ? openingText(node.children) : undefined;
        }
    }
}

/** Hacker News gives the first paragraph no `<p>`; this adds it. */
function wrapOpening(nodes: HnNode[]): HnNode[] {
    const end = nodes.findIndex((n) => n.type === 'p' || n.type === 'pre');
    const opening = end === -1 ? nodes : nodes.slice(0, end);
    const isBlank = opening.every((n) => n.type === 'text' && !n.text.trim());
    const rest = nodes.slice(opening.length);
    return isBlank ? rest : [{ type: 'p', children: opening }, ...rest];
}

/** A paragraph starting with `>` is a quote (shown without it); with `[1]`, a footnote. */
function toneParagraph(node: HnNode): HnNode {
    if (node.type !== 'p') return node;
    const first = openingText(node.children);
    if (!first) return node;

    if (/^\s*>/.test(first.text)) {
        first.text = first.text.replace(/^[\s>]+/, '');
        return { type: 'quote', children: node.children };
    }
    return /^\s*\[\d+\]/.test(first.text) ? { type: 'footnote', children: node.children } : node;
}

/** `DOMParser` builds an inert document: no scripts run and nothing is loaded. */
export function parseHnHtml(html: string): HnNode[] {
    const body = new DOMParser().parseFromString(html, 'text/html').body;
    return wrapOpening(toNodes(body)).map(toneParagraph);
}
