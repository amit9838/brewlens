const Pulse = ({ className }: { className: string }) => <div className={`animate-pulse rounded-xl bg-line-strong ${className}`} />;

/** Placeholder grid shown while the Homebrew catalogue loads. */
export default function SkeletonGrid({ count = 12 }: { count?: number }) {
    return (
        <div role="status" aria-label="Loading packages" className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-4">
            {Array.from({ length: Math.min(count, 12) }).map((_, i) => (
                <div key={i} className="flex flex-col rounded-2xl bg-surface p-6">
                    <div className="flex items-center gap-4">
                        <Pulse className="h-14 w-14 shrink-0 !rounded-full" />
                        <div className="flex min-w-0 flex-1 flex-col gap-2"><Pulse className="h-5 w-3/4" /><Pulse className="h-3.5 w-2/5" /></div>
                    </div>
                    <div className="mt-5 flex gap-2"><Pulse className="h-6 w-24 !rounded-full" /></div>
                    <div className="mt-3 flex flex-col gap-2"><Pulse className="h-3.5 w-full" /><Pulse className="h-3.5 w-3/5" /></div>
                </div>
            ))}
        </div>
    );
}
