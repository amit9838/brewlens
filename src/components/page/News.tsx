/**
 * @file News.tsx
 * Hacker News stories (macOS, new Mac apps, front page) and Homebrew blog posts,
 * one tab per feed. The open tab and the sort order live in the `?tab=` and
 * `?sort=` search params.
 */
import { ArrowBigUp, ArrowUpDown, ArrowUpRight, MessageSquare, Newspaper } from 'lucide-react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { useNews } from '../../hooks/useNews';
import { hostName, timeAgo } from '../../lib/format';
import { AppIcon } from '../ui/AppIcon';
import { Dropdown } from '../ui/Dropdown';
import { EmptyState, PillButton, SectionHead, Segmented } from '../ui/kit';
import ErrorState from './Error';
import type { NewsFeed, NewsItem } from '../../types';

const TABS: { value: NewsFeed; label: string }[] = [
    { value: 'macos', label: 'macOS' },
    { value: 'apps', label: 'New apps' },
    { value: 'top', label: 'Top stories' },
    { value: 'homebrew', label: 'Homebrew' },
];

type Sort = 'relevance' | 'recent';

const SORTS: { value: Sort; label: string; description: string }[] = [
    { value: 'relevance', label: 'Relevance', description: 'Most points first' },
    { value: 'recent', label: 'Recent', description: 'Newest first' },
];

/** One story. The title link covers the row; the discussion link sits above it. */
function NewsRow({ item }: { item: NewsItem }) {
    const published = new Date(item.publishedAt);
    return (
        <li className="relative flex items-start gap-3.5 border-b border-line px-4 py-4 transition-colors last:border-b-0 hover:bg-surface sm:px-6">
            {item.points !== undefined && (
                <div className="flex h-11 w-9 shrink-0 flex-col items-center justify-center text-[13px] font-bold text-ink-soft">
                    <ArrowBigUp size={20} aria-hidden="true" className="text-muted" />
                    {item.points}
                    <span className="sr-only">{item.points === 1 ? ' point' : ' points'}</span>
                </div>
            )}
            <AppIcon name={hostName(item.url)} homepage={new URL(item.url).origin} size={44} />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink no-underline after:absolute after:inset-0 after:content-[''] hover:text-ink"
                >
                    <span className="line-clamp-2 text-base font-bold break-words">{item.title}</span>
                </a>
                {item.summary && <p className="m-0 line-clamp-2 text-sm break-words text-ink-soft">{item.summary}</p>}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted">
                    <span className="max-w-full truncate">{hostName(item.url)}</span>
                    <time dateTime={published.toISOString()} title={published.toLocaleString()}>{timeAgo(item.publishedAt)}</time>
                    {item.discussionUrl && (
                        <a
                            href={item.discussionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${item.comments} comments on Hacker News about ${item.title}`}
                            className="relative z-10 inline-flex h-7 items-center gap-1.5 rounded-full bg-chip px-2.5 font-semibold text-ink-soft no-underline hover:bg-line-strong hover:text-ink"
                        >
                            <MessageSquare size={14} aria-hidden="true" />{item.comments}
                        </a>
                    )}
                </div>
            </div>
            <ArrowUpRight size={18} aria-hidden="true" className="hidden shrink-0 text-muted sm:block" />
        </li>
    );
}

const NewsSkeleton = () => (
    <div role="status" aria-label="Loading news">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="m-3 h-16 animate-pulse rounded-2xl bg-chip" />)}
    </div>
);

export default function News() {
    const [params, setParams] = useSearchParams();
    const feed = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'macos';

    useDocumentMeta({
        title: 'Mac & Homebrew News | BrewLens',
        description: 'Hacker News top stories, macOS news, new Mac apps from Show HN, and Homebrew release posts.',
    });

    // The front page reads best by points; the other feeds by date.
    const defaultSort: Sort = feed === 'top' ? 'relevance' : 'recent';
    const sort = SORTS.find((s) => s.value === params.get('sort'))?.value ?? defaultSort;

    const { data, error, isFetching, refetch } = useNews(feed);
    const items = useMemo(() => [...(data ?? [])].sort((a, b) => sort === 'relevance'
        ? (b.points ?? 0) - (a.points ?? 0)
        : b.publishedAt - a.publishedAt), [data, sort]);

    const updateParam = (key: 'tab' | 'sort', value: string | null) => setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
    }, { replace: true });
    const setFeed = (next: NewsFeed) => updateParam('tab', next === 'macos' ? null : next);
    const retry = <PillButton disabled={isFetching} onClick={() => refetch()}>Try again</PillButton>;
    // Saved stories stay on screen if a refresh fails.
    const hasItems = items.length > 0;

    return (
        <section aria-labelledby="news-title" className="flex flex-col gap-6">
            <SectionHead
                level={1}
                id="news-title"
                title="News"
                action={
                    <div className="flex max-w-full flex-wrap items-center gap-2 max-sm:w-full">
                        {/* Blog posts have no points to sort by. */}
                        {feed !== 'homebrew' && (
                            <Dropdown
                                label="Sort stories" value={sort} onChange={(v) => updateParam('sort', v)} options={SORTS}
                                icon={<ArrowUpDown size={16} aria-hidden="true" className="text-muted" />}
                            />
                        )}
                        <Segmented
                            size="lg" label="News feed" value={feed} onChange={setFeed} options={TABS}
                            // Tighter tabs on phones so all four fit; scrolls if they still don't.
                            className="no-scrollbar max-w-full overflow-x-auto max-sm:w-full max-sm:[&>button]:flex-auto max-sm:[&>button]:px-2 max-sm:[&>button]:text-[13px]"
                        />
                    </div>
                }
            />

            {hasItems ? (
                <ul className="m-0 list-none overflow-hidden rounded-3xl bg-raised p-0 shadow-[0_0_0_1px_var(--line)]">
                    {items.map((item) => <NewsRow key={item.id} item={item} />)}
                </ul>
            ) : error ? (
                <div className="flex flex-col items-center">
                    <ErrorState error={error} />
                    {retry}
                </div>
            ) : data ? (
                <EmptyState icon={<Newspaper size={24} />} title="No stories right now" text="Check back later." action={retry} />
            ) : (
                <div className="overflow-hidden rounded-3xl bg-raised shadow-[0_0_0_1px_var(--line)]">
                    <NewsSkeleton />
                </div>
            )}
        </section>
    );
}
