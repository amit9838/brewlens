/**
 * @file NewsDetail.tsx
 * One Hacker News story (`/stories/:id`) with its text and comments, or a job
 * post, which has no comments. Read only: voting and replying happen on Hacker News.
 */
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import {
    ArrowBigUp, ArrowUpRight, Check, FoldHorizontal, MessageSquare, Newspaper, Share, UnfoldHorizontal,
} from 'lucide-react';
import { useCopy } from '../../hooks/useCopy';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { useNewsStory } from '../../hooks/useNewsStory';
import { useStorage } from '../../hooks/useStorage';
import { hostName, timeAgo } from '../../lib/format';
import { AppIcon } from '../ui/AppIcon';
import { CommentThread } from '../ui/CommentThread';
import { HnText } from '../ui/HnText';
import { BackButton, CardTitle, EmptyState, IconButton, PillButton, PillLink, Segmented } from '../ui/kit';
import ErrorState from './Error';
import SkeletonStory from './SkeletonStory';
import type { NewsStory } from '../../types';

/** Top-level threads shown at first, and added by "Show more". */
const PAGE_SIZE = 20;

/** How wide the text of the post and the comments may run inside the card. */
const WIDTHS = [
    { value: 'reading', label: 'Reading width text', icon: FoldHorizontal },
    { value: 'full', label: 'Full width text', icon: UnfoldHorizontal },
] as const;

type Width = (typeof WIDTHS)[number]['value'];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function StoryHeader({ story }: { story: NewsStory }) {
    const published = new Date(story.publishedAt);
    const isTextPost = story.url === story.discussionUrl;
    return (
        <header className="flex flex-col gap-5 p-4 sm:p-6">
            <div className="flex items-start gap-4">
                <AppIcon name={hostName(story.url)} homepage={new URL(story.url).origin} size={56} />
                <div className="flex min-w-0 flex-col gap-2">
                    <h1 id="story-title" className="m-0 text-[clamp(22px,3vw,30px)] leading-tight font-extrabold tracking-[-0.025em] break-words">
                        {story.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                        {!isTextPost && <span className="max-w-full truncate">{hostName(story.url)}</span>}
                        {story.author && <span className="max-w-full truncate">by {story.author}</span>}
                        <time dateTime={published.toISOString()} title={published.toLocaleString()}>{timeAgo(story.publishedAt)}</time>
                        {story.points !== undefined && (
                            <span className="inline-flex items-center gap-1">
                                <ArrowBigUp size={16} aria-hidden="true" />{plural(story.points, 'point')}
                            </span>
                        )}
                    </div>
                </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
                {!isTextPost && (
                    <PillLink href={story.url} variant="dark">
                        {story.comments === undefined ? 'View job post' : 'Read article'}<ArrowUpRight size={18} aria-hidden="true" />
                    </PillLink>
                )}
                <PillLink href={story.discussionUrl}>Open on Hacker News<ArrowUpRight size={18} aria-hidden="true" /></PillLink>
            </div>
            {story.html && <HnText html={story.html} className="border-t border-line pt-4" />}
        </header>
    );
}

function Comments({ story }: { story: NewsStory & { comments: number } }) {
    const [limit, setLimit] = useState(PAGE_SIZE);
    const remaining = story.thread.length - limit;

    if (story.thread.length === 0) {
        return (
            <EmptyState
                icon={<MessageSquare size={24} />}
                title="No comments yet"
                text="Start the discussion on Hacker News."
                action={<PillLink href={story.discussionUrl}>Open on Hacker News</PillLink>}
            />
        );
    }

    return (
        <section className="flex flex-col gap-1 px-4 pt-5 sm:px-6">
            <CardTitle>{plural(story.comments, 'comment')}</CardTitle>
            <ul className="m-0 list-none p-0">
                {story.thread.slice(0, limit).map((comment) => <CommentThread key={comment.id} comment={comment} />)}
            </ul>
            {remaining > 0 && (
                <div className="flex justify-center border-t border-line-strong py-5">
                    <PillButton onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                        Show more ({plural(remaining, 'thread')} left)
                    </PillButton>
                </div>
            )}
        </section>
    );
}

export default function NewsDetail() {
    const { id = '' } = useParams();
    const { data: story, error, isFetching, refetch } = useNewsStory(id);
    const { copy, isCopied } = useCopy();
    const [width, setWidth] = useStorage<Width>('brewlens_story_width', 'reading', 'local');

    useDocumentMeta({
        title: story ? `${story.title} | BrewLens` : 'Stories | BrewLens',
        description: !story ? undefined : story.comments === undefined
            ? 'A job post from a Y Combinator company on Hacker News.'
            : `${plural(story.points ?? 0, 'point')} and ${plural(story.comments, 'comment')} on Hacker News.`,
    });

    return (
        <section aria-labelledby={story ? 'story-title' : undefined} className="flex flex-col gap-6">
            <div className="-mt-4 -mb-4 flex items-center justify-between gap-3">
                <BackButton fallback="/stories" fallbackLabel="Back to Stories" />
                <div className="flex gap-1.5">
                    {/* Below `md` the card is narrower than the text limit, so there is nothing to choose. */}
                    {story && (
                        <Segmented
                            label="Text width" value={width} onChange={setWidth}
                            // As tall as the button beside it.
                            className="max-md:hidden [&>button]:h-9 [&>button]:px-3"
                            options={WIDTHS.map((w) => ({
                                value: w.value,
                                label: (
                                    <span title={w.label}>
                                        <w.icon size={18} aria-hidden="true" />
                                        <span className="sr-only">{w.label}</span>
                                    </span>
                                ),
                            }))}
                        />
                    )}
                    <IconButton aria-label="Copy link to this page" title="Copy link" onClick={() => copy(window.location.href, 'link')}>
                        {isCopied('link') ? <Check size={18} /> : <Share size={18} />}
                    </IconButton>
                </div>
            </div>

            {story ? (
                <article data-width={width} className="overflow-hidden rounded-3xl bg-surface/75 shadow-[0_0_0_1px_var(--line)] dark:bg-raised">
                    <StoryHeader story={story} />
                    {story.comments !== undefined && (
                        <>
                            {/* A band, darker than the card, between the story and its discussion. */}
                            <div aria-hidden="true" className="h-1 bg-line-strong dark:bg-canvas" />
                            {/* Keyed so "Show more" starts over for another story. */}
                            <Comments key={story.id} story={{ ...story, comments: story.comments }} />
                        </>
                    )}
                </article>
            ) : story === null ? (
                <EmptyState
                    icon={<Newspaper size={24} />}
                    title="Story not found"
                    text="It may have been removed from Hacker News."
                    action={<PillLink to="/stories" variant="dark">Browse stories</PillLink>}
                />
            ) : error ? (
                <div className="flex flex-col items-center">
                    <ErrorState error={error} />
                    <PillButton disabled={isFetching} onClick={() => refetch()}>Try again</PillButton>
                </div>
            ) : (
                <SkeletonStory />
            )}
        </section>
    );
}
