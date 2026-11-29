/**
 * @file CommentThread.tsx
 * One Hacker News comment with its replies. Each can be collapsed; pointing at or
 * focusing its button highlights the line beside the replies it would hide.
 */
import { memo, useState } from 'react';
import { timeAgo } from '../../lib/format';
import { cn } from '../../lib/utils';
import { HnText } from './HnText';
import type { NewsComment } from '../../types';

/** Replies indent this many levels; deeper ones stay level and name who they answer. */
const MAX_INDENT = 4;

const countReplies = (c: NewsComment): number => c.replies.reduce((n, r) => n + 1 + countReplies(r), 0);

interface Props {
    comment: NewsComment;
    /** 0 for a top-level comment */
    depth?: number;
    replyingTo?: string;
}

export const CommentThread = memo(function CommentThread({ comment, depth = 0, replyingTo }: Props) {
    const [open, setOpen] = useState(true);
    const author = comment.author ?? 'unknown';
    const published = new Date(comment.publishedAt);
    const hidden = countReplies(comment);
    const replies = `${hidden} ${hidden === 1 ? 'reply' : 'replies'}`;

    return (
        <li className={cn('flex min-w-0 flex-col gap-1', depth === 0 && 'border-b border-line py-4 last:border-b-0')}>
            {/* One row while open. Collapsed, the button moves below the author; it stays the
                same element either way, so keyboard focus isn't lost. */}
            <div className={cn('flex min-w-0 gap-x-2', open ? 'items-center' : 'flex-col items-start')}>
                <div className="flex min-h-7 min-w-0 max-w-full flex-wrap items-center gap-x-2 text-[13px] text-muted">
                    <span className="truncate font-bold text-ink">{author}</span>
                    <time dateTime={published.toISOString()} title={published.toLocaleString()}>{timeAgo(comment.publishedAt)}</time>
                    {depth > MAX_INDENT && replyingTo && <span className="truncate">replying to {replyingTo}</span>}
                </div>
                <button
                    type="button"
                    onClick={() => setOpen((v) => !v)}
                    aria-expanded={open}
                    aria-label={`${open ? 'Hide' : 'Show'} comment by ${author}${!open && hidden ? `, ${replies} hidden` : ''}`}
                    className={cn(
                        'inline-flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 text-[13px] font-semibold',
                        open ? 'bg-transparent px-1.5 text-muted hover:bg-chip hover:text-ink' : 'bg-accent-soft px-2.5 text-accent-ink hover:bg-accent-tint',
                    )}
                >
                    {open ? 'hide (−)' : hidden > 0 ? `+${hidden} Show` : 'Show'}
                </button>
            </div>

            {open && (
                <>
                    {comment.html
                        ? <HnText html={comment.html} />
                        : <p className="m-0 text-sm italic text-muted">Comment deleted</p>}
                    {comment.replies.length > 0 && (
                        <ul className={cn(
                            'm-0 mt-2 flex list-none flex-col gap-3 p-0',
                            // The selector names this comment's own button, so parents' lines stay as they are.
                            depth < MAX_INDENT && 'border-l-2 border-line pl-3 transition-colors sm:pl-4 [li:has(>div>button:is(:hover,:focus-visible))>&]:border-accent',
                        )}>
                            {comment.replies.map((reply) => (
                                <CommentThread key={reply.id} comment={reply} depth={depth + 1} replyingTo={author} />
                            ))}
                        </ul>
                    )}
                </>
            )}
        </li>
    );
});
