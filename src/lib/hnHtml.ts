/**
 * @file hnHtml.ts
 * Turns the HTML of a Hacker News comment into a small tree that is safe to render.
 * Comments are written by strangers, so the HTML is never inserted into the page:
 * only the tags below survive, without attributes, and anything else is reduced to
 * its text.
 */
import { webUrl } from './format';

export type HnNode =
    | { type: 'text'; text: string }
    | { type: 'p' | 'i' | 'pre' | 'code'; children: HnNode[] }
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

/** `DOMParser` builds an inert document: no scripts run and nothing is loaded. */
export function parseHnHtml(html: string): HnNode[] {
    return toNodes(new DOMParser().parseFromString(html, 'text/html').body);
}
