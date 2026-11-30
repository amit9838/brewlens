/**
 * @file SkeletonStory.tsx
 * Placeholder for the story detail page, shaped like it: one card with the story,
 * the comment count and a few threads with replies, so nothing jumps when it loads.
 */
import { cn } from '../../lib/utils';

// `line-strong`, because `chip` barely shows against the cards in either theme.
const Pulse = ({ className }: { className: string }) => <div className={cn('animate-pulse rounded-full bg-line-strong', className)} />;

/** Each thread lists the width of its lines, then of each reply's lines. */
const THREADS = [
    { lines: ['w-full', 'w-11/12', 'w-3/5'], replies: [['w-4/5', 'w-2/5'], ['w-2/3']] },
    { lines: ['w-5/6', 'w-1/2'], replies: [] },
    { lines: ['w-full', 'w-3/4'], replies: [['w-11/12', 'w-1/3']] },
];

/** Author and time, then the lines of text, spaced like a comment. */
function Comment({ lines }: { lines: string[] }) {
    return (
        <div className="flex flex-col gap-1">
            <div className="flex h-7 items-center gap-2">
                <Pulse className="h-3.5 w-24" />
                <Pulse className="h-3 w-16" />
            </div>
            <div className="flex max-w-[88ch] flex-col">
                {lines.map((width, i) => (
                    <div key={i} className="flex h-[27px] items-center"><Pulse className={cn('h-3.5', width)} /></div>
                ))}
            </div>
        </div>
    );
}

export default function SkeletonStory() {
    return (
        <div role="status" aria-label="Loading story" className="overflow-hidden rounded-3xl bg-surface/75 shadow-[0_0_0_1px_var(--line)] dark:bg-raised">
            <div className="flex flex-col gap-5 p-4 sm:p-6">
                <div className="flex items-start gap-4">
                    <Pulse className="h-14 w-14 shrink-0 !rounded-lg" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                        {/* The title takes one line on wide screens and usually two on phones. */}
                        <div className="flex flex-col sm:h-[37px] sm:justify-center">
                            <div className="flex h-7 items-center sm:h-8"><Pulse className="h-6 w-4/5 max-w-xl !rounded-xl sm:h-8" /></div>
                            <div className="flex h-7 items-center sm:hidden"><Pulse className="h-6 w-3/5 !rounded-xl" /></div>
                        </div>
                        <div className="flex h-5 items-center gap-3">
                            <Pulse className="h-3.5 w-24" />
                            <Pulse className="h-3.5 w-20" />
                            <Pulse className="h-3.5 w-16 max-sm:hidden" />
                        </div>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                    <Pulse className="h-11 w-36" />
                    <Pulse className="h-11 w-48" />
                </div>
            </div>

            <div className="h-1 bg-line-strong dark:bg-canvas" />

            <div className="flex flex-col gap-1 px-4 pt-5 sm:px-6">
                <div className="flex h-7 items-center"><Pulse className="h-5 w-36" /></div>
                <div>
                    {THREADS.map((thread, i) => (
                        <div key={i} className="flex flex-col gap-1 border-b border-line-strong py-5 last:border-b-0">
                            <Comment lines={thread.lines} />
                            {thread.replies.length > 0 && (
                                <div className="mt-2 flex flex-col gap-3 border-l-2 border-line-strong pl-3 dark:border-line sm:pl-4">
                                    {thread.replies.map((lines, j) => <Comment key={j} lines={lines} />)}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
