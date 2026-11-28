/**
 * @file news.ts
 * News for the `/news` page: Hacker News, through its Algolia search API, which
 * is keyless and CORS-enabled.
 */
import type { NewsFeed, NewsItem } from '../types';

const HN_API = 'https://hn.algolia.com/api/v1';
const HN_DISCUSSION = 'https://news.ycombinator.com/item?id=';

const HN_LIMIT = 30;

/** Title-only, exact-word search, so URLs, typos and "machines" don't match "mac". */
const TITLE_SEARCH = {
    restrictSearchableAttributes: 'title',
    typoTolerance: 'false',
    queryType: 'prefixNone',
};

const HN_QUERIES: Record<NewsFeed, { path: 'search' | 'search_by_date'; params: Record<string, string> }> = {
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

/** The stories of one news tab. */
export async function fetchNews(feed: NewsFeed, signal?: AbortSignal): Promise<NewsItem[]> {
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

    return hits.flatMap((hit): NewsItem[] => {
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
}
