/**
 * @file CommentThread.tsx
 * One Hacker News comment with its replies. Long discussions open a piece at a
 * time: two levels, three comments per level, and "+N show" for the rest. A
 * comment with replies can be collapsed; pointing at or focusing its button
 * highlights the line beside the replies it would hide.
 */
import { memo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { timeAgo } from '../../lib/format';
import { cn } from '../../lib/utils';
import { HnText } from './HnText';
import type { NewsComment } from '../../types';

/** Replies indent this many levels; deeper ones stay level and name who they answer. */
const MAX_INDENT = 4;
/** Levels that open together: a comment and its replies. */
const LEVELS_AT_ONCE = 2;
/** Replies shown to one comment before the rest are asked for. */
const REPLIES_AT_ONCE = 3;

const countReplies = (c: NewsComment): number => c.replies.reduce((n, r) => n + 1 + countReplies(r), 0);

/** The "+N show" link, for hidden replies and for a collapsed comment. */
function ShowMore({ count, label, className, ...props }: React.ComponentPropsWithRef<'button'> & { count: number; label: string }) {
    return (
        <button
            type="button"
            aria-label={`+${count} show ${label}`}
            {...props}
            className={cn('h-7 cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-accent-ink hover:underline', className)}
        >
            +{count} show
        </button>
    );
}

interface Props {
    comment: NewsComment;
    /** 0 for a top-level comment */
    depth?: number;
    replyingTo?: string;
}

export const CommentThread = memo(function CommentThread({ comment, depth = 0, replyingTo }: Props) {
    const [open, setOpen] = useState(true);
    // Every second level starts closed, so only two levels open at once.
    const [repliesShown, setRepliesShown] = useState(depth % LEVELS_AT_ONCE < LEVELS_AT_ONCE - 1);
    const [allShown, setAllShown] = useState(false);
    const listRef = useRef<HTMLUListElement>(null);
    const toggleRef = useRef<HTMLButtonElement>(null);
    const author = comment.author ?? 'unknown';
    const published = new Date(comment.publishedAt);
    const hidden = countReplies(comment);
    const shown = allShown ? comment.replies : comment.replies.slice(0, REPLIES_AT_ONCE);
    const rest = comment.replies.length - shown.length;

    // Collapsing swaps one button for the other, so focus follows to the new one.
    const toggle = () => {
        flushSync(() => setOpen((v) => !v));
        toggleRef.current?.focus();
    };

    // The pressed button disappears, so focus moves to the first comment it revealed.
    const reveal = (show: () => void, index: number) => {
        flushSync(show);
        (listRef.current?.children[index] as HTMLElement | undefined)?.focus();
    };

    return (
        <li tabIndex={-1} className={cn('flex min-w-0 flex-col gap-1', depth === 0 && 'border-b border-line-strong py-5 last:border-b-0')}>
            {/* One row while open. Collapsed, the "+N show" link sits below the author. */}
            <div className={cn('flex min-w-0 gap-x-2', open ? 'items-center' : 'flex-col items-start')}>
                <div className="flex min-h-7 min-w-0 max-w-full flex-wrap items-center gap-x-2 text-[13px] text-muted">
                    <span className="truncate font-bold text-ink">{author}</span>
                    <time dateTime={published.toISOString()} title={published.toLocaleString()}>{timeAgo(comment.publishedAt)}</time>
                    {depth > MAX_INDENT && replyingTo && <span className="truncate">replying to {replyingTo}</span>}
                </div>
                {/* Nothing sits under a comment without replies, so there is nothing to hide. */}
                {hidden > 0 && (open ? (
                    <button
                        ref={toggleRef}
                        type="button"
                        onClick={toggle}
                        aria-expanded
                        aria-label={`Hide comment by ${author}`}
                        className="inline-flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent px-1.5 text-[13px] font-semibold text-muted hover:bg-line-strong hover:text-ink"
                    >
                        hide (−)
                    </button>
                ) : (
                    <ShowMore ref={toggleRef} count={hidden} label={`comment by ${author}`} onClick={toggle} aria-expanded={false} />
                ))}
            </div>

            {open && (
                <>
                    {comment.html
                        ? <HnText html={comment.html} />
                        : <p className="m-0 text-sm italic text-muted">Comment deleted</p>}
                    {comment.replies.length > 0 && !repliesShown && (
                        <ShowMore
                            count={hidden} label={`replies to ${author}`} className="self-start"
                            onClick={() => reveal(() => setRepliesShown(true), 0)}
                        />
                    )}
                    {comment.replies.length > 0 && repliesShown && (
                        <ul ref={listRef} className={cn(
                            'm-0 mt-2 flex list-none flex-col gap-3 p-0',
                            // The selector names this comment's own button, so parents' lines stay as they are.
                            depth < MAX_INDENT && 'border-l-2 border-line-strong pl-3 transition-colors dark:border-line sm:pl-4 [li:has(>div>button:is(:hover,:focus-visible))>&]:border-accent',
                        )}>
                            {shown.map((reply) => (
                                <CommentThread key={reply.id} comment={reply} depth={depth + 1} replyingTo={author} />
                            ))}
                            {rest > 0 && (
                                <li className="flex">
                                    <ShowMore
                                        count={rest} label={`more replies to ${author}`}
                                        onClick={() => reveal(() => setAllShown(true), REPLIES_AT_ONCE)}
                                    />
                                </li>
                            )}
                        </ul>
                    )}
                </>
            )}
        </li>
    );
});
