/**
 * @file Discover.tsx
 * Home page: featured hero carousel, editor's picks, "My Shelf" (bookmarks +
 * recently viewed), top charts and category browser.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Bot, ChevronLeft, ChevronRight, Code, Cpu, Database, Film, GitBranch, Globe, Network, Palette,
    Rocket, Sparkles, Terminal, Trash2, TrendingUp, Zap, type LucideIcon,
} from 'lucide-react';
import { useBrewData } from '../../hooks/useBrewData';
import { useBrewItems } from '../../hooks/useBrewItems';
import { useAnalytics } from '../../hooks/useAnalytics';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { useStorage } from '../../hooks/useStorage';
import { useBookmarks } from '../contexts/BookmarksContext';
import { useRecentlyViewed } from '../contexts/RecentlyViewedContext';
import { useModal } from '../contexts/ModalContexts';
import BookmarksModal from '../ui/BookmarksModal';
import { AppIcon } from '../ui/AppIcon';
import { InstallCommand } from '../ui/InstallCommand';
import { AppCard, CompactRow, CompactRowSkeleton, InstallsChip, StretchLink } from '../ui/AppCards';
import { Chip, EmptyState, IconButton, PillButton, PillLink, Segmented, SectionHead } from '../ui/kit';
import { EDITORS_PICKS_TOKENS, FEATURED_CASKS } from '../../data/curated';
import { CASK_CATEGORIES, getCategoryForToken, getCategoryStyle } from '../../data/categories';
import { formatCount, hostName, toNumber } from '../../lib/format';
import { cn, installCount, minMacosLabel } from '../../lib/utils';
import type { BrewItem } from '../../types';

const CATEGORIES: { id: string; label: string; desc: string; icon: LucideIcon; ink: string; type: 'cask' | 'formula' }[] = [
    { id: 'dev-tools', label: 'Dev Tools', desc: 'Terminals, IDEs & editors', icon: Terminal, ink: '#1D4ED8', type: 'cask' },
    { id: 'ai-tools', label: 'AI & LLM', desc: 'LLM runners & assistants', icon: Bot, ink: '#5B21B6', type: 'cask' },
    { id: 'design', label: 'Design & Creative', desc: 'Photo, vector, 3D & media', icon: Palette, ink: '#9D174D', type: 'cask' },
    { id: 'media', label: 'Media & Games', desc: 'Players, streaming & gaming', icon: Film, ink: '#B91C1C', type: 'cask' },
    { id: 'browsers', label: 'Internet', desc: 'Browsers, chat, VPN & security', icon: Globe, ink: '#0E7490', type: 'cask' },
    { id: 'productivity', label: 'Productivity', desc: 'Notes, office & system tools', icon: Zap, ink: '#166534', type: 'cask' },
    { id: 'languages', label: 'Languages & Build', desc: 'Compilers, runtimes & build', icon: Code, ink: '#0F766E', type: 'formula' },
    { id: 'databases', label: 'Databases', desc: 'SQL, NoSQL & caching', icon: Database, ink: '#92400E', type: 'formula' },
    { id: 'devops', label: 'DevOps & Infra', desc: 'Containers, K8s & cloud CLIs', icon: Rocket, ink: '#065F46', type: 'formula' },
    { id: 'cli-tools', label: 'CLI Tools', desc: 'Shell enhancers & text tools', icon: Cpu, ink: '#2E2E33', type: 'formula' },
    { id: 'networking', label: 'Networking', desc: 'DNS, proxies & diagnostics', icon: Network, ink: '#1E40AF', type: 'formula' },
    { id: 'git', label: 'Git & VCS', desc: 'Version control & collaboration', icon: GitBranch, ink: '#166534', type: 'formula' },
];

/** Tinted tile that reads well in both themes from a single ink colour. */
const tint = (ink: string) =>
    ({ '--c': ink } as React.CSSProperties);
const tintClass = 'bg-[color-mix(in_srgb,var(--c)_14%,transparent)] text-[var(--c)] dark:text-[color-mix(in_srgb,var(--c)_55%,white)]';

/**
 * Category colour washed in from the top-right corner of the featured card, over the
 * theme's secondary surface. Literal class names so Tailwind generates them (same
 * families as categories.ts).
 */
const FEATURED_TINT: Record<string, string> = {
    amber: 'from-amber-500/25', blue: 'from-blue-500/25', cyan: 'from-cyan-500/25', emerald: 'from-emerald-500/25',
    indigo: 'from-indigo-500/25', lime: 'from-lime-500/25', orange: 'from-orange-500/25', pink: 'from-pink-500/25',
    purple: 'from-purple-500/25', rose: 'from-rose-500/25', sky: 'from-sky-500/25', slate: 'from-slate-500/25',
    teal: 'from-teal-500/25', violet: 'from-violet-500/25', zinc: 'from-zinc-500/15',
};

/** Apps shown per My Shelf tab (bookmarks, recently viewed). All bookmarks stay in the Bookmarks dialog. */
const SHELF_LIMIT = 10;

/** Editor's Picks: rows per page and number of pages behind the arrows. */
const PICKS_PER_PAGE = 4;
const PICKS_PAGES = 3;

/** Round arrow button for Editor's Picks. */
const arrowBtn = 'relative z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-line bg-raised/70 text-ink backdrop-blur-md hover:bg-raised';

/** Still installable: not deprecated or disabled by Homebrew. */
const isAvailable = (item: BrewItem) => !item.deprecated && !item.disabled;

// ── Hero ─────────────────────────────────────────────────────────────────────

function Hero({ items }: { items: BrewItem[] }) {
    const [active, setActive] = useState(0);
    const [direction, setDirection] = useState<1 | -1>(1);
    const [paused, setPaused] = useState(false);

    const slides = useMemo(() => {
        const byToken = new Map(items.map((i) => [i.token, i]));
        return FEATURED_CASKS.map((t) => byToken.get(t)).filter(Boolean) as BrewItem[];
    }, [items]);
    const total = slides.length;

    useEffect(() => {
        if (paused || total < 2) return;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        const t = setInterval(() => {
            setDirection(1);
            setActive((a) => (a + 1) % total);
        }, 6000);
        return () => clearInterval(t);
    }, [paused, total]);

    const wrap = 'min-h-[392px] flex-[1_1_100%] lg:flex-[0_0_65%]';
    const item = slides[active];
    if (!item) {
        const bone = 'animate-pulse bg-line-strong';
        return (
            <div className={`flex ${wrap} flex-col gap-4 overflow-hidden rounded-[28px] border border-line bg-chip px-5 py-7 sm:px-8`} aria-hidden="true">
                <div className="flex h-11 items-center justify-between gap-3">
                    <div className={`h-8 w-36 rounded-full ${bone}`} />
                    <div className="flex gap-2"><div className={`h-11 w-11 rounded-full ${bone}`} /><div className={`h-11 w-11 rounded-full ${bone}`} /></div>
                </div>
                <div className="mt-auto flex flex-col gap-6 pt-2 sm:flex-row sm:items-center">
                    <div className={`h-[124px] w-[124px] rounded-[28px] ${bone}`} />
                    <div className="flex flex-col gap-3 sm:flex-1">
                        <div className={`h-7 w-44 rounded-full ${bone}`} />
                        <div className={`h-12 w-1/2 rounded-lg ${bone}`} />
                        <div className={`h-6 w-4/5 rounded-lg ${bone}`} />
                    </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                    <div className={`h-[52px] w-[360px] max-w-full rounded-full ${bone}`} />
                    <div className={`h-11 w-[150px] self-center rounded-full ${bone}`} />
                </div>
            </div>
        );
    }

    const categoryOf = (slide: BrewItem) => {
        const id = getCategoryForToken(slide, CASK_CATEGORIES);
        return id === 'all' ? undefined : CASK_CATEGORIES.find((c) => c.id === id);
    };
    const cat = categoryOf(item);
    const catStyle = getCategoryStyle(cat?.color ?? 'zinc');
    const installs = installCount(item, '30d');
    const macos = minMacosLabel(item.raw);
    const step = (d: 1 | -1) => {
        setDirection(d);
        setActive((a) => (a + d + total) % total);
    };
    const show = (i: number) => {
        setDirection(i < active ? -1 : 1);
        setActive(i);
    };
    // Applied to elements keyed by slide, so it replays on every change.
    const slideIn = direction === 1 ? 'motion-safe:animate-slide-next' : 'motion-safe:animate-slide-prev';
    const arrow = 'bg-raised/60 backdrop-blur-md hover:bg-raised';

    return (
        <article
            aria-roledescription="carousel"
            aria-label={`Featured app: ${item.name}`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className={`relative isolate flex ${wrap} flex-col gap-4 overflow-hidden rounded-[28px] border border-line bg-chip px-5 py-7 sm:px-8`}
        >
            {/* One tint per slide, so the old colour fades out while the new one slides in. */}
            {slides.map((s, i) => (
                <div
                    key={s.token}
                    aria-hidden="true"
                    className={cn(
                        'pointer-events-none absolute -inset-x-8 inset-y-0 -z-20 bg-radial-[at_82%_15%] to-transparent to-70% motion-safe:transition-opacity motion-safe:duration-500',
                        FEATURED_TINT[categoryOf(s)?.color ?? 'zinc'] ?? FEATURED_TINT.zinc,
                        i === active ? slideIn : 'opacity-0',
                    )}
                />
            ))}
            {item.homepage && (
                <img
                    key={`glow-${item.token}`}
                    src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(item.homepage)}&sz=128`}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-8 -top-8 -z-10 h-[300px] w-[300px] object-contain opacity-30 blur-[70px] saturate-150 motion-safe:animate-glide-left"
                />
            )}

            <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-wrap gap-2">
                    <Chip tone="raised" className="h-8 border border-line bg-raised/70 px-3.5 text-sm backdrop-blur-md">
                        <Sparkles size={14} fill="#FFB547" stroke="#FFB547" />Featured app
                    </Chip>
                    {cat && (
                        <Chip key={item.token} className={cn('h-8 px-3.5 text-sm', catStyle.badgeBg, catStyle.badgeColor, slideIn)}>{cat.label}</Chip>
                    )}
                </div>
                <div className="flex gap-2">
                    <IconButton onClick={() => step(-1)} aria-label="Previous featured app" className={arrow}><ChevronLeft size={18} /></IconButton>
                    <IconButton onClick={() => step(1)} aria-label="Next featured app" className={arrow}><ChevronRight size={18} /></IconButton>
                </div>
            </div>

            <div key={`info-${item.token}`} className="mt-auto flex flex-col items-start gap-6 pt-2 sm:flex-row sm:items-center">
                <div className={slideIn}>
                    <AppIcon name={item.name} homepage={item.homepage} size={124} radius={28} shadow />
                </div>
                <div className={cn('flex w-full min-w-0 flex-col items-start gap-2.5 sm:flex-1 motion-safe:[animation-delay:80ms]', slideIn)}>
                    {/* Keeps its height while the install count is loading. */}
                    <div className="flex min-h-7 flex-wrap gap-2">
                        {installs !== undefined && (
                            <Chip tone="oss"><TrendingUp size={15} />{formatCount(installs)} installs last month</Chip>
                        )}
                        {item.package.isFoss && <Chip tone="oss">Open Source</Chip>}
                    </div>
                    <h2 className="m-0 max-w-full truncate text-[clamp(34px,4vw,50px)] font-extrabold leading-[1.1] tracking-[-0.04em] text-ink">{item.name}</h2>
                    <p className="m-0 line-clamp-2 text-[19px] font-medium leading-snug text-ink-soft">{item.desc}</p>
                    <div className="flex max-w-full flex-wrap items-center gap-x-2 text-sm font-medium text-muted">
                        <span className="max-w-[12rem] truncate">v{item.version}</span>
                        {macos && <><span aria-hidden="true">·</span><span>{macos}</span></>}
                        {item.homepage && (
                            <>
                                <span aria-hidden="true">·</span>
                                <a href={item.homepage} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate text-muted underline underline-offset-2 hover:text-ink">
                                    {hostName(item.homepage)}
                                </a>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
                <InstallCommand command={item.installCmd} subtle />
                <PillLink to={`/cask/${item.token}`} className="border-line bg-raised/70 backdrop-blur-md hover:bg-raised hover:text-ink">
                    View details<ChevronRight size={16} strokeWidth={2.4} />
                </PillLink>
                <div className="ml-auto flex gap-1.5 py-2" role="tablist" aria-label="Featured apps">
                    {slides.map((s, i) => (
                        <button
                            key={s.token}
                            type="button"
                            role="tab"
                            aria-selected={i === active}
                            aria-label={`Show ${s.name}`}
                            onClick={() => show(i)}
                            className={`h-1.5 cursor-pointer rounded-full border-0 p-0 transition-all ${i === active ? 'w-5 bg-ink' : 'w-1.5 bg-ink/25'}`}
                        />
                    ))}
                </div>
            </div>
        </article>
    );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function Discover() {
    useDocumentMeta({
        title: 'BrewLens — The Homebrew App Store',
        description: 'Browse, search, and discover Homebrew casks and formulae in your browser. Trending apps, categories, bookmarks, and Brewfile tools — no terminal required.',
    });

    const { data: casks = [] } = useBrewData('cask');
    const { data: formulae = [] } = useBrewData('formula');
    const { bookmarks } = useBookmarks();
    const { recentItems, clearRecent } = useRecentlyViewed();
    const { openModal } = useModal();

    // Tabs and the picks page live in sessionStorage, so they survive leaving Discover and coming back.
    const [shelfPick, setShelfPick] = useStorage<'bm' | 'rv' | null>('discover_shelf', null);
    // An empty tab gives way to the one with items, unless the visitor clicked it during this visit.
    const [shelfClicked, setShelfClicked] = useState(false);
    const preferred = shelfPick ?? 'bm';
    const preferredCount = preferred === 'bm' ? bookmarks.length : recentItems.length;
    const shelf: 'bm' | 'rv' = shelfClicked || preferredCount ? preferred : preferred === 'bm' ? 'rv' : 'bm';
    const setShelf = (value: 'bm' | 'rv') => {
        setShelfClicked(true);
        setShelfPick(value);
    };
    const clearHistory = () => {
        setShelfClicked(false);
        clearRecent();
    };
    const [pickPageSaved, setPickPage] = useStorage('discover_picks_page', 0);
    const [chartTab, setChartTab] = useStorage<'all' | 'cask' | 'formula'>('discover_chart', 'all');

    const caskByToken = useMemo(() => new Map(casks.map((c) => [c.token, c])), [casks]);
    const formulaByToken = useMemo(() => new Map(formulae.map((f) => [f.token, f])), [formulae]);

    // Featured and picks are fetched on their own, so they render without waiting for the full lists.
    // Each section appears once all of its items have settled, so rows don't reorder as they arrive.
    // Deprecated and disabled casks are left out; the curated draws include spares for that.
    const featured = useBrewItems('cask', FEATURED_CASKS, { details: true });
    const pickItems = useBrewItems('cask', EDITORS_PICKS_TOKENS);
    const slides = useMemo(() => (featured.isLoading ? [] : featured.items.filter(isAvailable).slice(0, 5)), [featured]);
    const allPicks = useMemo(
        () => (pickItems.isLoading ? [] : pickItems.items.filter(isAvailable).slice(0, PICKS_PER_PAGE * PICKS_PAGES)),
        [pickItems],
    );
    // Only full pages, so the list keeps its height when paging.
    const pickPages = Math.max(1, Math.min(PICKS_PAGES, Math.floor(allPicks.length / PICKS_PER_PAGE)));
    // A reload draws new picks, possibly fewer pages, so keep the saved page in range.
    const pickPage = Math.min(pickPageSaved, pickPages - 1);
    const picks = allPicks.slice(pickPage * PICKS_PER_PAGE, (pickPage + 1) * PICKS_PER_PAGE);
    const stepPicks = (d: number) => setPickPage((pickPage + d + pickPages) % pickPages);

    const { data: caskStats } = useAnalytics('cask', '30d');
    const { data: formulaStats } = useAnalytics('formula', '30d');

    const chart = useMemo(() => {
        const rows = [
            ...(chartTab !== 'formula' ? caskStats?.items.slice(0, 8) ?? [] : []),
            ...(chartTab !== 'cask' ? formulaStats?.items.slice(0, 8) ?? [] : []),
        ].sort((a, b) => toNumber(b.count) - toNumber(a.count)).slice(0, 8);
        return rows.map((r) => {
            const meta = (r.type === 'cask' ? caskByToken : formulaByToken).get(r.token);
            return { ...r, name: meta?.name ?? r.token, homepage: meta?.homepage, desc: meta?.desc };
        });
    }, [chartTab, caskStats, formulaStats, caskByToken, formulaByToken]);

    return (
        <>
            {/* FEATURE + EDITOR'S PICKS */}
            <section id="top" className="flex flex-wrap items-stretch gap-8">
                <Hero items={slides} />
                <aside id="picks" aria-labelledby="picks-title" className="flex min-w-0 flex-[2_1_420px] flex-col">
                    <div className="mb-1 flex items-center justify-between gap-3">
                        <h2 id="picks-title" className="text-[30px] font-bold tracking-[-0.025em]">Editor’s Picks</h2>
                        {pickPages > 1 && (
                            <div className="mr-4 flex items-center gap-2">
                                <span className="text-[13px] font-medium text-muted" aria-live="polite">{pickPage + 1} / {pickPages}</span>
                                <button type="button" onClick={() => stepPicks(-1)} aria-label="Previous editor's picks" className={arrowBtn}><ChevronLeft size={18} /></button>
                                <button type="button" onClick={() => stepPicks(1)} aria-label="Next editor's picks" className={arrowBtn}><ChevronRight size={18} /></button>
                            </div>
                        )}
                    </div>
                    <div className="flex flex-1 flex-col">
                    {picks.length === 0 && Array.from({ length: 4 }).map((_, i) => <CompactRowSkeleton key={i} iconSize={56} className="flex-1" />)}
                    {picks.map((p) => (
                        <CompactRow
                            key={p.id}
                            name={p.name} token={p.token} type="cask" homepage={p.homepage}
                            desc={p.desc} iconSize={56} chevron className="flex-1"
                            meta={<><Chip mono className="h-6 max-w-[8rem] truncate px-2 text-xs">v{p.version}</Chip><Chip className="h-6 px-2 text-xs">Cask</Chip>{p.package.isFoss && <Chip tone="oss" className="h-6 px-2 text-xs">Open Source</Chip>}</>}
                        />
                    ))}
                    </div>
                </aside>
            </section>

            {/* MY SHELF: hidden until there is a bookmark or a recently viewed app */}
            {(bookmarks.length > 0 || recentItems.length > 0) && (
                <section id="shelf" aria-labelledby="shelf-title" className="flex flex-col gap-4">
                    <SectionHead
                        eyebrow="Your bookmarks and recently viewed apps"
                        title="My Shelf"
                        id="shelf-title"
                        action={
                            <div className="flex flex-wrap items-center gap-2">
                                {shelf === 'rv' && recentItems.length > 0 && (
                                    <PillButton variant="ghost" className="h-10 text-sm text-muted" onClick={clearHistory}><Trash2 size={15} />Clear history</PillButton>
                                )}
                                {shelf === 'bm' && bookmarks.length > 0 && (
                                    <PillButton variant="ghost" className="h-10 text-sm" onClick={() => openModal(() => <BookmarksModal />, { size: 'lg' })}>Manage</PillButton>
                                )}
                                <Segmented
                                    label="Shelf"
                                    value={shelf}
                                    onChange={setShelf}
                                    options={[{ value: 'bm', label: 'Bookmarks' }, { value: 'rv', label: 'Recently Viewed' }]}
                                />
                            </div>
                        }
                    />
                    {shelf === 'bm' ? (
                        bookmarks.length ? (
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-3">
                                {bookmarks.slice(0, SHELF_LIMIT).map((b) => <AppCard key={b.id} item={b} />)}
                            </div>
                        ) : (
                            <div className="rounded-[20px] bg-surface"><EmptyState icon={<Sparkles size={22} />} title="No bookmarks yet" text="Tap the bookmark on any app to keep it on your shelf." /></div>
                        )
                    ) : recentItems.length ? (
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
                            {recentItems.slice(0, SHELF_LIMIT).map((r) => (
                                <div key={r.id} className="relative flex items-center gap-3.5 rounded-[18px] bg-surface p-3.5 transition-colors hover:bg-chip">
                                    <AppIcon name={r.name} homepage={r.homepage} size={56} />
                                    <div className="min-w-0 flex-1">
                                        <StretchLink to={`/${r.type}/${r.token}`} className="block truncate text-base font-semibold">{r.name}</StretchLink>
                                        <div className="truncate text-sm text-muted">{r.desc}</div>
                                        <div className="mt-0.5 truncate font-mono text-xs text-muted">v{r.version}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-[20px] bg-surface"><EmptyState icon={<Sparkles size={22} />} title="Nothing here yet" text="Apps you open will show up here for three days." /></div>
                    )}
                </section>
            )}

            {/* TOP CHARTS */}
            <section id="charts" aria-labelledby="charts-title" className="flex flex-col gap-4">
                <SectionHead
                    eyebrow="Most installed in the last 30 days"
                    title="Top Charts"
                    id="charts-title"
                    action={
                        <div className="flex items-center gap-3">
                            <Link to="/analytics" className="text-sm font-semibold text-accent-ink no-underline hover:underline">See full charts →</Link>
                            <Segmented
                                label="Chart type"
                                value={chartTab}
                                onChange={setChartTab}
                                options={[{ value: 'all', label: 'All' }, { value: 'cask', label: 'Mac Apps' }, { value: 'formula', label: 'Command Line' }]}
                            />
                        </div>
                    }
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {chart.length === 0 && Array.from({ length: 8 }).map((_, i) => <CompactRowSkeleton key={i} iconSize={60} card rank />)}
                    {chart.map((r, i) => (
                        <CompactRow
                            key={`${r.type}-${r.token}`}
                            rank={i + 1} iconSize={60} card
                            name={r.name} token={r.token} type={r.type} homepage={r.homepage} desc={r.desc ?? '\u00A0'}
                            meta={<><InstallsChip count={formatCount(r.count)} /><Chip className="h-6 px-2 text-xs">{r.type === 'cask' ? 'Cask' : 'Formula'}</Chip></>}
                        />
                    ))}
                </div>
            </section>

            {/* CATEGORIES */}
            <section id="categories" aria-labelledby="cat-title" className="flex flex-col gap-4">
                <SectionHead eyebrow="Casks for your Mac, formulae for your terminal" title="Browse by Category" id="cat-title" />
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                    {CATEGORIES.map((c) => (
                        <Link
                            key={c.id}
                            to={`/all?category=${c.id}&type=${c.type}`}
                            className="flex flex-col gap-2.5 rounded-[18px] bg-surface p-4 text-ink no-underline transition-colors hover:bg-chip hover:text-ink"
                        >
                            <span style={tint(c.ink)} className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${tintClass}`}><c.icon size={18} strokeWidth={2.2} /></span>
                            <span>
                                <span className="block text-[15px] font-semibold">{c.label}</span>
                                <span className="mt-0.5 block text-[13px] text-muted">{c.desc}</span>
                            </span>
                            <span className={`text-[11px] font-bold tracking-[0.06em] ${c.type === 'cask' ? 'text-[#1D4ED8] dark:text-[#93B4FF]' : 'text-accent-ink'}`}>{c.type.toUpperCase()}</span>
                        </Link>
                    ))}
                </div>
            </section>
        </>
    );
}
