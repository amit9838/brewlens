/**
 * @file simpleIcons.ts
 * Looks up a package's brand mark on Simple Icons (https://simpleicons.org).
 *
 * A name alone isn't enough: many unrelated products share one. An icon is used
 * only when the source Simple Icons took it from belongs to the package's
 * homepage, or the app is listed in `data/brandIcons.ts`.
 *
 * Two releases are read: the current one upgrades favicons, and the old v3 one
 * (which still has marks removed since, e.g. Microsoft's) stands in where there
 * is no usable favicon.
 */
import { BRAND_ICON_SLUGS } from '../data/brandIcons';
import { hostName } from './format';

const INDEX_URL = 'https://cdn.jsdelivr.net/npm/simple-icons@16/data/simple-icons.json';
const iconUrl = (slug: string) => `https://cdn.simpleicons.org/${slug}`;
const V3_URL = 'https://cdn.jsdelivr.net/npm/simple-icons@v3';
const v3IndexUrl = `${V3_URL}/_data/simple-icons.json`;
const v3IconUrl = (slug: string) => `${V3_URL}/icons/${slug}.svg`;
/** GitHub's colour, for its mark taken from v3 (those files carry none). */
const GITHUB_COLOR = '#181717';

export interface BrandIcon {
    /** Brand colour, `#RRGGBB` */
    color: string;
    /** SVG path data on a 24×24 view box */
    path: string;
}

interface IndexEntry {
    title: string;
    slug: string;
    /** Brand colour without `#` */
    hex: string;
    source: string;
    aliases?: { aka?: string[] };
}

type Index = Map<string, IndexEntry[]>;

const simplify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** v3 lists no slugs; its file names follow from the title (".NET" → `dot-net`). */
const v3Slug = (title: string) =>
    title.toLowerCase()
        .replace(/\+/g, 'plus').replace(/^\./, 'dot-').replace(/\.$/, '-dot').replace(/\./g, '-dot-')
        .replace(/&/g, 'and')
        .normalize('NFD').replace(/[^a-z0-9-]/g, '');

/**
 * Who a URL belongs to: the account on a code forge (`github.com/owner`),
 * otherwise the registered domain (`developer.android.com` → `android.com`).
 */
function ownerOf(url: string): string | undefined {
    try {
        const { hostname, pathname } = new URL(url);
        const host = hostname.replace(/^www\./, '');
        if (host === 'github.com' || host === 'gitlab.com') {
            const account = pathname.split('/')[1];
            return account ? `${host}/${account.toLowerCase()}` : undefined;
        }
        if (host.endsWith('.github.io') || host.endsWith('.gitlab.io')) return host;
        const parts = host.split('.');
        // `example.co.uk` keeps three labels.
        const keep = parts.length > 2 && parts.at(-1)!.length === 2 && parts.at(-2)!.length <= 3 ? 3 : 2;
        return parts.slice(-keep).join('.');
    } catch {
        return undefined;
    }
}

/** True when the icon was taken from a place that belongs to the homepage. */
function isSameBrand(entry: IndexEntry, homepage: string): boolean {
    const home = ownerOf(homepage);
    const source = ownerOf(entry.source);
    if (!home || !source) return false;
    if (home === source) return true;
    // Icons taken from a repository: `ghostty.org` and github.com/ghostty-org/….
    return home.split('.')[0] === entry.slug
        && /^(github|gitlab)\.com\//.test(source)
        && simplify(entry.source).includes(entry.slug);
}

/** Every icon by its simplified title and aliases. */
async function fetchIndex(url: string): Promise<Index> {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Simple Icons index unavailable');
    const json = (await res.json()) as IndexEntry[] | { icons: IndexEntry[] };
    const byName: Index = new Map();
    for (const entry of Array.isArray(json) ? json : json.icons) {
        const icon = { ...entry, slug: entry.slug ?? v3Slug(entry.title) };
        for (const name of [icon.title, ...(icon.aliases?.aka ?? [])]) {
            const key = simplify(name);
            byName.set(key, [...(byName.get(key) ?? []), icon]);
        }
    }
    return byName;
}

const indexes = new Map<string, Promise<Index>>();

/** Each release's list is fetched once per visit. */
function loadIndex(url: string): Promise<Index> {
    let index = indexes.get(url);
    if (!index) {
        index = fetchIndex(url).catch((error: unknown) => {
            indexes.delete(url); // try again next time
            throw error;
        });
        indexes.set(url, index);
    }
    return index;
}

/** The icon whose name matches the package and whose source matches its homepage. */
async function findEntry(indexUrl: string, name: string, homepage: string): Promise<IndexEntry | undefined> {
    const byName = await loadIndex(indexUrl);
    // "Docker Desktop" and "Malwarebytes for Mac" are listed without the ending.
    const short = name.replace(/\s+(desktop|browser|app|for mac(os)?)$/i, '');
    for (const candidate of [name, short]) {
        const match = byName.get(simplify(candidate))?.find((e) => isSameBrand(e, homepage));
        if (match) return match;
    }
    return undefined;
}

/**
 * Only the colour and path data are kept, so no outside markup is ever rendered.
 * @param color - Used when the file itself has no `fill`
 */
async function fetchSvg(url: string, color?: string): Promise<BrandIcon | null> {
    const res = await fetch(url);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('Simple Icons CDN unavailable');
    const svg = await res.text();
    const fill = /fill="(#[0-9a-f]{6})"/i.exec(svg)?.[1] ?? color;
    const path = /<path d="([^"]+)"/.exec(svg)?.[1];
    return fill && path ? { color: fill, path } : null;
}

/** The package's current brand mark, or `null` when there is none we can trust. */
export async function fetchBrandIcon(name: string, homepage: string): Promise<BrandIcon | null> {
    const slug = Object.hasOwn(BRAND_ICON_SLUGS, name)
        ? BRAND_ICON_SLUGS[name]
        : (await findEntry(INDEX_URL, name, homepage))?.slug;
    return slug ? fetchSvg(iconUrl(slug)) : null;
}

/**
 * A mark for a package without a usable favicon: its own from v3, or GitHub's
 * for a package hosted there, else `null`.
 */
export async function fetchFallbackIcon(name: string, homepage: string): Promise<BrandIcon | null> {
    const entry = await findEntry(v3IndexUrl, name, homepage);
    if (entry) return fetchSvg(v3IconUrl(entry.slug), `#${entry.hex}`);
    return hostName(homepage) === 'github.com' ? fetchSvg(v3IconUrl('github'), GITHUB_COLOR) : null;
}
