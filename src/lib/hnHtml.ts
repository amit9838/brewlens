/**
 * @file hnHtml.ts
 * Turns the HTML of a Hacker News comment into a small tree that is safe to render.
 * Comments are written by strangers, so the HTML is never inserted into the page:
 * only the tags below survive, without attributes, and anything else is reduced to
 * its text. Hacker News has no markup for quotes, footnotes, lists or inline code,
 * so those are read from the way people type them.
 */
import { webUrl } from './format';

export type HnNode =
    | { type: 'text'; text: string }
    | { type: 'p' | 'quote' | 'footnote' | 'i' | 'pre' | 'code'; children: HnNode[] }
    | { type: 'a'; href: string; children: HnNode[] }
    | { type: 'ul' | 'li'; children: HnNode[] }
    | { type: 'ol'; start: number; children: HnNode[] };

/** "- ", "* ", "• ", "1. " or "1) " */
const LIST_MARKER = /^\s*(?:[-*•]|(\d{1,2})[.)])\s+/;
/** A line break followed by a list marker. */
const BEFORE_ITEM = /\n(?=\s*(?:[-*•]|\d{1,2}[.)])\s)/;
/** Text between backticks on one line; the capture keeps it when splitting. */
const BACKTICKED = /`([^`\n]+)`/;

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

/** `` `like this` `` becomes inline code. Code blocks, code and link text stay as typed. */
function markCode(nodes: HnNode[]): HnNode[] {
    return nodes.flatMap((node): HnNode[] => {
        if (node.type === 'p' || node.type === 'i') return [{ ...node, children: markCode(node.children) }];
        if (node.type !== 'text') return [node];
        // Splitting on a capture group puts the code at the odd positions.
        return node.text.split(BACKTICKED).flatMap((text, i): HnNode[] => {
            if (i % 2) return [{ type: 'code', children: [{ type: 'text', text }] }];
            return text ? [{ type: 'text', text }] : [];
        });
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

/** Lines of a paragraph that start with a list marker become paragraphs of their own. */
function splitItems(node: HnNode): HnNode[] {
    if (node.type !== 'p') return [node];
    const parts: HnNode[][] = [[]];
    for (const child of node.children) {
        if (child.type !== 'text') {
            parts[parts.length - 1].push(child);
            continue;
        }
        child.text.split(BEFORE_ITEM).forEach((text, i) => {
            if (i > 0) parts.push([]);
            parts[parts.length - 1].push({ type: 'text', text });
        });
    }
    return parts
        .filter((children) => children.some((c) => c.type !== 'text' || c.text.trim()))
        .map((children) => ({ type: 'p', children }));
}

/** Gathers paragraphs that start with a list marker into lists, without the marker. */
function toLists(nodes: HnNode[]): HnNode[] {
    const result: HnNode[] = [];
    for (const node of nodes) {
        const first = node.type === 'p' ? openingText(node.children) : undefined;
        const marker = first?.text.match(LIST_MARKER);
        if (node.type !== 'p' || !first || !marker) {
            result.push(node);
            continue;
        }
        first.text = first.text.slice(marker[0].length);
        const type = marker[1] ? 'ol' : 'ul';
        const item: HnNode = { type: 'li', children: node.children };
        const last = result[result.length - 1];
        if (last && last.type === type) last.children.push(item);
        else if (type === 'ol') result.push({ type, start: Number(marker[1]), children: [item] });
        else result.push({ type, children: [item] });
    }
    return result;
}

/** `DOMParser` builds an inert document: no scripts run and nothing is loaded. */
export function parseHnHtml(html: string): HnNode[] {
    const body = new DOMParser().parseFromString(html, 'text/html').body;
    return toLists(wrapOpening(markCode(toNodes(body))).flatMap(splitItems).map(toneParagraph));
}
