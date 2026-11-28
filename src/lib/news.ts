/**
 * @file news.ts
 * News for the `/news` page: Hacker News (through its Algolia search API) and the
 * Homebrew blog's Atom feed. Both are keyless and CORS-enabled.
 */
import type { NewsFeed, NewsItem } from '../types';

const HN_API = 'https://hn.algolia.com/api/v1';
const HN_DISCUSSION = 'https://news.ycombinator.com/item?id=';
const BLOG_FEED = 'https://brew.sh/atom.xml';

const HN_LIMIT = 30;
const BLOG_LIMIT = 20;

/** Title-only, exact-word search, so URLs, typos and "machines" don't match "mac". */
const TITLE_SEARCH = {
    restrictSearchableAttributes: 'title',
    typoTolerance: 'false',
    queryType: 'prefixNone',
};

type HnFeed = Exclude<NewsFeed, 'homebrew'>;

const HN_QUERIES: Record<HnFeed, { path: 'search' | 'search_by_date'; params: Record<string, string> }> = {
    macos: {
        path: 'search_by_date',
        params: { ...TITLE_SEARCH, tags: 'story', query: 'macos', numericFilters: 'points>50' },
    },
    apps: {
        path: 'search_by_date',
        params: { ...TITLE_SEARCH, tags: 'show_hn', query: 'mac macos', optionalWords: 'mac macos', numericFilters: 'points>20' },
    },
    // The stories on the front page right now, on any topic.
    top: { path: 'search', params: { tags: 'front_page' } },
};

/** The fields requested from the search API. */
interface HnHit {
    objectID: string;
    title?: string | null;
    url?: string | null;
    points?: number | null;
    num_comments?: number | null;
    author?: string;
    created_at_i: number;
}

/** The URL if it is a web link, so a feed can't hand us `javascript:` and the like. */
function webUrl(value: string | null | undefined): string | undefined {
    try {
        const url = new URL(value ?? '');
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
    } catch {
        return undefined;
    }
}

async function fetchHackerNews(feed: HnFeed, signal?: AbortSignal): Promise<NewsItem[]> {
    const { path, params } = HN_QUERIES[feed];
    const query = new URLSearchParams({
        ...params,
        hitsPerPage: String(HN_LIMIT),
        attributesToRetrieve: 'title,url,points,num_comments,author,created_at_i',
        attributesToHighlight: '[]',
    });
    const res = await fetch(`${HN_API}/${path}?${query}`, { signal });
    if (!res.ok) throw new Error(`Failed to load Hacker News (${res.status})`);
    const { hits }: { hits: HnHit[] } = await res.json();

    const items = hits.flatMap((hit): NewsItem[] => {
        if (!hit.title) return [];
        const discussionUrl = `${HN_DISCUSSION}${encodeURIComponent(hit.objectID)}`;
        return [{
            id: hit.objectID,
            title: hit.title,
            url: webUrl(hit.url) ?? discussionUrl,
            publishedAt: hit.created_at_i * 1000,
            discussionUrl,
            points: hit.points ?? 0,
            comments: hit.num_comments ?? 0,
            author: hit.author,
        }];
    });
    // The front page comes back in no useful order.
    return feed === 'top' ? items.sort((a, b) => (b.points ?? 0) - (a.points ?? 0)) : items;
}

/** Release posts are titled with the bare version: "7.0.0" → "Homebrew 7.0.0". */
function blogTitle(title: string): string {
    return /^\d+(\.\d+)+$/.test(title) ? `Homebrew ${title}` : title;
}

async function fetchHomebrewBlog(signal?: AbortSignal): Promise<NewsItem[]> {
    const res = await fetch(BLOG_FEED, { signal });
    if (!res.ok) throw new Error(`Failed to load the Homebrew blog (${res.status})`);
    const xml = new DOMParser().parseFromString(await res.text(), 'application/xml');
    if (xml.querySelector('parsererror')) throw new Error('The Homebrew blog feed could not be read');

    const items = Array.from(xml.querySelectorAll('entry')).flatMap((entry): NewsItem[] => {
        const text = (tag: string) => entry.querySelector(`:scope > ${tag}`)?.textContent?.trim() || undefined;
        const title = text('title');
        const url = webUrl(entry.querySelector(':scope > link')?.getAttribute('href'));
        const publishedAt = Date.parse(text('published') ?? text('updated') ?? '');
        if (!title || !url || Number.isNaN(publishedAt)) return [];
        return [{ id: url, title: blogTitle(title), url, publishedAt, summary: text('summary') }];
    });
    return items.sort((a, b) => b.publishedAt - a.publishedAt).slice(0, BLOG_LIMIT);
}

/** The items of one news tab. */
export function fetchNews(feed: NewsFeed, signal?: AbortSignal): Promise<NewsItem[]> {
    return feed === 'homebrew' ? fetchHomebrewBlog(signal) : fetchHackerNews(feed, signal);
}
