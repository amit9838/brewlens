/**
 * @file format.ts
 * Small presentation helpers shared across pages.
 */

/** Parses Homebrew's "1,234" analytics strings (or plain numbers). */
export function toNumber(value: string | number | undefined | null): number {
    if (value === undefined || value === null) return NaN;
    if (typeof value === 'number') return value;
    return Number(value.replace(/,/g, ''));
}

/** 1234 → "1.2k", 1_200_000 → "1.2M". Returns "—" for missing values. */
export function formatCount(value: string | number | undefined | null): string {
    const n = toNumber(value);
    if (!Number.isFinite(n)) return '—';
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
    return String(n);
}

const RELATIVE_TIME = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** Largest first; months and years are averages, which is close enough for "3 months ago". */
const TIME_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_557_600_000],
    ['month', 2_629_800_000],
    ['day', 86_400_000],
    ['hour', 3_600_000],
    ['minute', 60_000],
];

/** A past time in milliseconds → "3 days ago", "yesterday", "just now". */
export function timeAgo(time: number, now = Date.now()): string {
    const diff = time - now;
    const match = TIME_UNITS.find(([, ms]) => -diff >= ms);
    if (!match) return 'just now';
    const [unit, ms] = match;
    return RELATIVE_TIME.format(Math.trunc(diff / ms), unit);
}

/** The URL if it is a web link, so outside data can't hand us `javascript:` and the like. */
export function webUrl(value: string | null | undefined): string | undefined {
    try {
        const url = new URL(value ?? '');
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
    } catch {
        return undefined;
    }
}

/** `https://www.typora.io/dl` → `typora.io`. Returns the input if it isn't a URL. */
export function hostName(url: string): string {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return url;
    }
}

/** Tile colours for the letter fallback when a package has no favicon. */
const TILE_COLORS = [
    '#1D8FB8', '#C8643F', '#6D4BD8', '#4A5160', '#E0861A', '#2E7D4F',
    '#0F6CBD', '#3B5BDB', '#D9963A', '#B4462B', '#7A4FBF', '#3C873A',
    '#C6302B', '#24292F', '#0E7490', '#9D174D',
];

/** Deterministic colour for a token so the same app always gets the same tile. */
export function tileColor(seed: string): string {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
    return TILE_COLORS[Math.abs(h) % TILE_COLORS.length];
}

/** Perceived brightness of a `#RRGGBB` colour, from 0 (black) to 1 (white). */
export function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** One or two letters for an icon tile: "Azure CLI" → "A", "jq" → "jq". */
export function tileLetters(name: string): string {
    const clean = name.trim();
    if (clean.length <= 2) return clean;
    return clean[0].toUpperCase();
}

/** Writes text to the clipboard, falling back to a hidden textarea. */
export async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand('copy');
            ta.remove();
            return ok;
        } catch {
            return false;
        }
    }
}

/** Install command for a token, used where we only have analytics rows. */
export function installCommand(type: 'cask' | 'formula', token: string): string {
    return type === 'cask' ? `brew install --cask ${token}` : `brew install ${token}`;
}
