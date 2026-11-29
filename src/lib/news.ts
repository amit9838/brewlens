/**
 * @file news.ts
 * Data for the `/stories` pages, from Hacker News. Stories and comments come from its
 * Algolia search API; the official API only supplies the order of the comments.
 * Both are keyless and CORS-enabled.
 */
import { webUrl } from './format';
import type { NewsComment, NewsFeed, NewsItem, NewsStory } from '../types';

const HN_API = 'https://hn.algolia.com/api/v1';
const HN_RANKING_API = 'https://hacker-news.firebaseio.com/v0';
const HN_DISCUSSION = 'https://news.ycombinator.com/item?id=';

const HN_LIMIT = 30;
/** The comment order is optional, so a slow answer isn't waited for. */
const RANKING_TIMEOUT = 5000;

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
    // Y Combinator startups announcing themselves.
    launches: { path: 'search_by_date', params: { tags: 'launch_hn' } },
    // Hiring posts from Y Combinator companies.
    jobs: { path: 'search_by_date', params: { tags: 'job' } },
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

const discussionLink = (id: string) => `${HN_DISCUSSION}${encodeURIComponent(id)}`;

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
        const discussionUrl = discussionLink(hit.objectID);
        return [{
            id: hit.objectID,
            title: hit.title,
            url: webUrl(hit.url) ?? discussionUrl,
            publishedAt: hit.created_at_i * 1000,
            discussionUrl,
            points: feed === 'jobs' ? undefined : hit.points ?? 0,
            comments: feed === 'jobs' ? undefined : hit.num_comments ?? 0,
            author: hit.author,
        }];
    });
}

/** A story or comment from the items endpoint, with everything below it. */
interface HnTreeItem {
    id: number;
    type: string;
    title?: string | null;
    url?: string | null;
    text?: string | null;
    points?: number | null;
    author?: string | null;
    created_at_i: number;
    children?: HnTreeItem[];
}

/** Maps comments, leaving out deleted ones that nobody replied to. */
function toComments(items: HnTreeItem[]): NewsComment[] {
    return items.flatMap((item): NewsComment[] => {
        const replies = toComments(item.children ?? []);
        const html = item.text ?? '';
        if (!html && replies.length === 0) return [];
        return [{
            id: String(item.id),
            author: item.author ?? undefined,
            publishedAt: item.created_at_i * 1000,
            html,
            replies,
        }];
    });
}

const countComments = (comments: NewsComment[]): number =>
    comments.reduce((n, c) => n + (c.html ? 1 : 0) + countComments(c.replies), 0);

/** Top-level comment IDs in Hacker News order, or `[]` if that can't be loaded. */
async function fetchRanking(id: string): Promise<string[]> {
    try {
        const res = await fetch(`${HN_RANKING_API}/item/${id}.json`, { signal: AbortSignal.timeout(RANKING_TIMEOUT) });
        if (!res.ok) return [];
        const item: { kids?: number[] } | null = await res.json();
        return item?.kids?.map(String) ?? [];
    } catch {
        return [];
    }
}

/** Ranked comments first; the rest keep their order (oldest first) after them. */
function byRanking(comments: NewsComment[], ranking: string[]): NewsComment[] {
    const rank = new Map(ranking.map((id, i) => [id, i]));
    const of = (c: NewsComment) => rank.get(c.id) ?? ranking.length;
    return [...comments].sort((a, b) => of(a) - of(b));
}

/** One story with its comments, or `null` if there is no story with that ID. */
export async function fetchStory(id: string, signal?: AbortSignal): Promise<NewsStory | null> {
    if (!/^\d+$/.test(id)) return null;

    const [res, ranking] = await Promise.all([fetch(`${HN_API}/items/${id}`, { signal }), fetchRanking(id)]);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Failed to load the story (${res.status})`);
    const item: HnTreeItem = await res.json();
    // Comments have IDs of their own; they aren't stories.
    if (item.type === 'comment' || !item.title) return null;

    const thread = byRanking(toComments(item.children ?? []), ranking);
    const discussionUrl = discussionLink(id);
    const isJob = item.type === 'job';
    return {
        id,
        title: item.title,
        url: webUrl(item.url) ?? discussionUrl,
        publishedAt: item.created_at_i * 1000,
        discussionUrl,
        points: isJob ? undefined : item.points ?? 0,
        comments: isJob ? undefined : countComments(thread),
        author: item.author ?? undefined,
        html: item.text || undefined,
        thread,
    };
}
