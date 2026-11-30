# BrewLens — Module Reference


## `src/types.ts`

Central TypeScript type definitions shared across the entire app.

### `BrewType`
```ts
type BrewType = 'cask' | 'formula'
```
Discriminates between Homebrew GUI apps (casks) and CLI tools (formulae).

### `BrewPackage`
```ts
interface BrewPackage {
  verified: boolean   // Whether a source URL was found
  isFoss: boolean     // Whether the package is open source (see getSourceCodeStatus)
  fossUrl: string | null  // Direct link to source repository
}
```

### `BrewItem`
The normalized representation of any Homebrew package. All page components and cards consume this type.

| Field | Type | Description |
|---|---|---|
| `id` | string | Unique identifier (full_token for casks, name for formulae) |
| `type` | BrewType | 'cask' or 'formula' |
| `name` | string | Display name |
| `token` | string | Homebrew token used in install commands |
| `desc` | string | Package description |
| `version` | string | Current stable version |
| `homepage` | string? | Package homepage URL |
| `deprecated` | boolean? | Whether the package is deprecated |
| `disabled` | boolean? | Whether the package is disabled |
| `installCmd` | string | Ready-to-run install command |
| `package` | BrewPackage | Open source status info |
| `raw` | RawBrewData? | Full unmodified API response (fields BrewLens reads are typed, the rest `unknown`). Only on single-package fetches; list items leave it out to save memory |
| `_searchString` | string | Pre-computed lowercase search index |

### `NewsFeed` and `NewsItem`
`NewsFeed` is a tab of the Stories page (`'top' | 'apps' | 'launches' | 'jobs' | 'macos'`). `NewsItem` is one Hacker News story or job post: `id`, `title`, `url`, `publishedAt` (milliseconds), `discussionUrl`, and optional `points`, `comments` (both absent on job posts) and `author`.

### `NewsStory` and `NewsComment`
`NewsStory` is a `NewsItem` with the text of a text post (`html`) and its `thread`. A `NewsComment` has `id`, `author`, `publishedAt`, `html` (empty when deleted) and `replies`.

---

## `src/lib/utils.ts`

Core utility functions for API interaction and data transformation.

### `cn(...inputs)`
Merges Tailwind CSS class names using `clsx` + `tailwind-merge`. Handles conditional classes and deduplication.

### `normalizeItem(rawData, type, keepRaw = true)`
Transforms a raw Homebrew API object into a typed `BrewItem`. Called for every item in the list and detail fetches. `fetchBrewData` passes `keepRaw = false` for the full lists, so the parsed catalogue isn't kept in memory.

- Extracts the correct `id` and `name` based on type (casks use `full_token`, formulae use `name`)
- Builds `installCmd` from the type-specific prefix
- Calls `getSourceCodeStatus` to populate `package`
- Pre-computes `_searchString` for fast filtering

### `fetchBrewData(type, url?)`
Fetches and normalizes Homebrew data. Handles both list endpoints (returns array) and individual item endpoints (returns single object wrapped in array).

### `getSourceCodeStatus(rawData, type)`
Decides whether a package is open source and finds its source repository on a known host (`github.com`, `gitlab.com`, `bitbucket.org`, `codeberg.org`). URLs are parsed with `repoUrl()`, which returns the repository page (`https://github.com/owner/repo`) or `null`; a bare owner page doesn't count.

- **Formulae:** open source when the API gives a `license` (homebrew/core only accepts open-source software). Source link: the first repository in `urls.head.url`, `homepage` or `urls.stable.url`
- **Casks:** the API has no license, so a cask is open source when its `homepage` is a repository page, or when its token is in `OPEN_SOURCE_CASKS` (`data/curated.ts`). For listed casks the download `url` can also give the source link. A GitHub release download alone is not enough: many closed-source apps ship from release-only repositories
- `verified` is true when a source link was found (`fossUrl`)
- Changing the result changes the cached lists: bump `CACHE_VERSION` in `lib/queryPersister.ts`

---

## `src/hooks/useBrewData.ts`

React Query wrapper for all Homebrew API fetches.

```ts
useBrewData(type: BrewType, url?: string)
```

- Cache key includes both `type` and `url` so list and detail fetches are cached independently
- Uses the QueryClient defaults set in `App.tsx`: `staleTime: 10 minutes` (matches the API's own `max-age=600`) and `refetchOnWindowFocus: false`
- `useAnalytics` overrides `staleTime` to 1 hour, since Homebrew regenerates analytics daily

---

## `src/hooks/useBrewItems.ts`

```ts
useBrewItems(type: BrewType, tokens: string[], { details }?) // → { items: BrewItem[], isLoading: boolean }
```

A few packages by token, for Discover's featured carousel and Editor's Picks.

- If the full list is cached (repeat visit), items come from it, with no extra requests
- Otherwise each package is fetched from `/api/{type}/{token}.json`, all in parallel (a few KB each), so Discover renders long before the multi-MB lists arrive
- Uses the same query key as the detail page (`['brew', type, itemUrl(type, token)]`), so opening one of these packages is instant
- With `details: true` (the featured carousel) each package is fetched on its own even when the list is cached, for the fields only those responses carry (install counts, macOS requirement); list items stand in until they arrive
- Unknown tokens (404) are dropped; `isLoading` stays true until every request has settled, so rows don't reorder
- `fetchBrewData` sends single-package requests with `priority: 'high'` and the full lists with `priority: 'low'`

---

## `src/lib/queryPersister.ts`

Persists part of the React Query cache to IndexedDB (`idb-keyval`, key `brewlens_query_cache`) through `PersistQueryClientProvider` in `App.tsx`.

- Saves only successful full lists (`['brew', type]`), analytics, screenshot lookups and story lists; detail fetches and GitHub stars stay in memory
- `CACHE_MAX_AGE` (7 days): older data is discarded. The QueryClient's `gcTime` uses the same value, so a list isn't dropped from memory, and then from IndexedDB, while the tab is open
- `CACHE_VERSION`: bump it when `BrewItem`, `normalizeItem`, `AnalyticsData` or `NewsItem` change shape, so old saved data is thrown away
- If IndexedDB is unavailable, saves fail silently and the app works as before

---

## `src/lib/news.ts` and `src/hooks/useNews.ts`

```ts
fetchNews(feed: NewsFeed, signal?: AbortSignal): Promise<NewsItem[]>
useNews(feed: NewsFeed) // React Query, key ['news', feed], 30 min stale
```

- All feeds use the Hacker News search API (`hn.algolia.com`), 30 stories each. `macos` and `apps` match titles only, with a minimum score, newest first; `top` is the front page, in no particular order (the page sorts it); `launches` (`launch_hn`) and `jobs` (`job`) are newest first
- Only `http:` and `https:` links are kept; a story without an article links to its discussion
- Each feed is its own query, so only the open tab is fetched and a failed request affects only its tab
- `timeAgo()` in `lib/format.ts` formats the dates

### Stories and comments

```ts
fetchStory(id: string, signal?: AbortSignal): Promise<NewsStory | null>
useNewsStory(id: string) // React Query, key ['news-story', id], 5 min stale, not persisted
```

- One request to `hn.algolia.com/api/v1/items/:id` returns the story and its whole comment tree
- A second, optional request to `hacker-news.firebaseio.com` gives the Hacker News order of the top-level comments; if it fails or takes over 5 seconds, they stay oldest first. Replies are always oldest first
- Returns `null` for an ID that isn't all digits, isn't found, or belongs to a comment
- Deleted comments without replies are dropped, and `comments` counts what is left, so it can be lower than the number in the list

## `src/lib/hnHtml.ts` and `src/components/ui/HnText.tsx`

Comment HTML is written by strangers. `parseHnHtml(html)` reads it with `DOMParser`, which runs no scripts, into a small tree: only `p`, `i`, `pre`, `code` and web links survive, without attributes; `script` and `style` are dropped and anything else becomes its text. The leading text is wrapped in a paragraph, and a paragraph starting with `>` (also inside italics) becomes a `quote`, without the `>`, or with `[1]` a `footnote`. Paragraphs or lines starting with `-`, `*`, `•`, `1.` or `1)` become `ul` / `ol` lists. Text between backticks becomes inline `code`, highlighted, except inside code blocks and link text. `HnText` renders that tree as React elements: the writer's own text in `ink-soft` at 16px with open line spacing, to be easy on the eyes, quotes muted behind an accent bar, footnotes muted and smaller. Don't render this HTML any other way.

---

## `src/hooks/useDetailItem.ts`

Shared logic for `CaskDetail` and `FormulaeDetail`.

```ts
useDetailItem(type: BrewType)
```

Reads the token from the route, fetches `/api/{type}/:token.json` through `useBrewData` and records the item in recently viewed. Returns `{ token, apiUrl, item, isLoading, error }`.

---

## `src/hooks/usePagination.ts`

Generic pagination hook with localStorage persistence.

```ts
usePagination<T>(data: T[], itemsPerPage: number, storageKey?: string)
```

Returns `{ currentPage, setCurrentPage, totalPages, currentData }`.

- Reads saved page from `localStorage` on mount (keyed by `storageKey`)
- Clamps the page to the valid range during render (skipped while `data` is empty, so a saved page isn't reset before data loads)
- Writes the visible page to `localStorage` once data has loaded

---

## `src/hooks/useStorage.ts`

Generic hook for `localStorage` or `sessionStorage` with JSON serialization.

```ts
useStorage<T>(key: string, defaultValue: T, type?: 'local' | 'session')
```

- Defaults to `sessionStorage` (persists within tab session, clears on close)
- Auto-removes the key when value equals `defaultValue` or is empty (avoids stale entries)
- Handles JSON parse errors gracefully by falling back to `defaultValue`

---

## `src/components/contexts/ModalContexts.tsx`

Global modal state via React Context.

### Why factory pattern?
`openModal` accepts `() => ReactNode` (a factory function) rather than `ReactNode` directly. This prevents an infinite re-render loop: if JSX were stored directly in context state, every parent re-render would create new JSX, update context, trigger re-renders, and loop.

```ts
// Correct usage
openModal(() => <MyModal prop={value} />, options)

// NOT this — causes re-render loop
openModal(<MyModal prop={value} />, options)
```

### `ModalOptions`
| Option | Default | Description |
|---|---|---|
| `size` | — | Modal size class (unused in current layout) |
| `closeOnBackdropClick` | `true` | Close when clicking outside |
| `showCloseButton` | `true` | Show X button in top-right |

---

## `src/components/ui/kit.tsx`

Small design-system primitives used on every page: `Chip`, `Segmented` (pill tabs), `SectionHead`, `PillButton` / `PillLink` (variants: `outline`, `dark`, `accent`, `soft`, `ghost`, `danger`), `IconButton`, `BackButton` (history back, with a fallback route), `EmptyState`, `Card`, `CardTitle`, `Eyebrow`. Colours come from the CSS-variable tokens in `src/index.css` (light + `.dark`).

---

## `src/components/ui/Dropdown.tsx`

`PillButton` (`ghost` by default, or `outline`) that opens a listbox to pick one value, used for the story sort order and, on phones, the story feed. Props: `value`, `onChange`, `options` (`value`, `label`, optional `description`), `label` (accessible name), `icon`, `className`, `variant`, `menuClassName`. Arrows, Home and End move; Enter or Space picks; Escape, Tab or a press outside closes. The menu opens under the button, aligned to its left edge unless `menuClassName` says otherwise.

---

## `src/components/ui/AppCards.tsx`

Package presentations: `AppCard` (grid), `AppRow` (list), `CompactRow` (Editor's Picks / Top Charts) and `CompactRowSkeleton`. The whole card is a link via `StretchLink`. `FaviconGlow` renders the soft favicon colour wash behind cards. `AppCard` shows a round icon beside the name and tap, then the version, status and Open Source chips, then the description. List rows show a category tag coloured by the category's colour.

---

## `src/lib/simpleIcons.ts`

`fetchBrandIcon(name, homepage)` finds a package's mark on Simple Icons: the name must match a title or alias, and the icon's source must belong to the homepage (or the name is listed in `data/brandIcons.ts`). `fetchFallbackIcon` does the same against the old v3 release on jsDelivr, and gives a `github.com` homepage with no mark of its own GitHub's. Both return the brand colour and path data, or `null`. Each icon list comes from jsDelivr once per visit; upgrade SVGs come from `cdn.simpleicons.org`, fallback ones from jsDelivr.

`useBrandIcon` wraps it in React Query (persisted, scope `brandIcon`; a match stays fresh for 7 days, a miss for one). `useFallbackIcon` runs once `AppIcon` finds no usable favicon.

---

## `src/components/ui/AppIcon.tsx`

Rounded app tile (or a round one with `plate`): a Simple Icons mark (`useBrandIcon`, drawn by `BrandLogo`) if there is one, else a favicon (Google s2); `ycombinator.com` sites always show the bundled `assets/yc-logo.png` (from Wikimedia Commons). When that is unusable (the service's 16px placeholder globe, or a `github.com` homepage) it shows the fallback mark, else a coloured letter tile. In dark mode dark, near-monochrome logos are inverted (see `src/lib/iconTone.ts`, which samples the icon through the wsrv.nl image proxy because Google's favicon service sends no CORS headers).

---

## `src/components/ui/SearchPalette.tsx`

Global ⌘K / Ctrl+K search over all casks and formulae (arrow-key navigation). On `/all` the shortcut focuses the page's own search box instead. The shortcut label and platform check (`shortcutLabel`, `isMac`) live in `src/lib/platform.ts`.

---

## `src/components/ui/FiltersModal.tsx`

Explore's "Filters & view" dialog: grid/list view, source and status filters, fonts. Changes apply immediately.

---

## `src/lib/screenshots.ts`, `appStore.ts`, `flathub.ts`

Optional screenshots for a cask, shown only in `ScreenshotsCard` on the cask detail page. Clicking a shot opens `ScreenshotsModal` (`ui/ScreenshotsModal.tsx`), a larger viewer stepped with its arrow buttons or the ← / → keys.

- `caskBundleIds(raw)` pulls bundle ID candidates from the cask's `uninstall` / `zap` artifacts (`com.apple.*` excluded). `hasSingleApp(raw)` skips suites that install several apps.
- `fetchScreenshots(item)` tries `fetchAppStoreMedia` (iTunes Lookup, Mac listings only), then `fetchFlathubMedia`. Flathub search is POST-only and blocked by CORS, so its ID list (~90 KB) is fetched once per session and matched locally: bundle ID ignoring case, then name, then the only ID under the homepage's reversed domain; the last two must have the same homepage domain on Flathub.
- Returns `{ source, url, screenshots }` or `null`. Throws only when nothing was found and a source failed, so a network error isn't cached as "no screenshots".

`useScreenshots(item)` wraps it in React Query (key `['screenshots', token]`, 1-day stale time, no retry, persisted in IndexedDB).

---

## `src/components/page/BrewList.tsx`

Main browse/search page. The most complex component in the app.

### Filter system
Filters are stored as a `Set<string>` (serialized to array in sessionStorage via `useStorage`). Two filter groups are defined:

```ts
const groups = {
  foss: ['oss', 'proprietary'],   // mutually exclusive
  status: ['active', 'inactive'], // mutually exclusive
}
```

`toggleFilter(f)` clears siblings in the same group before adding the new filter, enforcing single-selection per group.

### Search
Uses `useDeferredValue` to keep the input responsive while filtering large lists. The actual filter runs against `_searchString` (pre-computed at normalization time).

### A-Z Index
`SearchIndexModal` sets `newChar` state. A `useEffect` watches `newChar`, finds the first item starting with that letter in the sorted data, calculates its page, and navigates there.

### Font exclusion
Cask tokens starting with `font-` are filtered out by default. The `showFonts` toggle (persisted in sessionStorage) re-includes them.

---

## `src/components/page/Analytics.tsx`

Install analytics leaderboard using Homebrew's analytics API.

- Fetches `cask-install/{period}.json` for 30d / 90d / 365d
- Separately fetches `cask.json` to get homepage URLs for favicon lookup
- Bar width is proportional to the top item's count (`barWidth = count / maxCount * 100`)
- Each row links to `/cask/:token` for the detail page
- Shows top 25 by default with a "View All" button

---

## `src/components/page/News.tsx`

The `/stories` page: one tab per feed, kept in `?tab=` (Top Stories is the default). Below `sm` the tabs are a `Dropdown`. A dropdown before the tabs sorts the loaded stories by Relevance (most points first) or Recent, kept in `?sort=`; without it, Top Stories uses Relevance and the other tabs Recent. YC Jobs has no sort: job posts have no points. Each row links to the story's detail page. Saved stories stay visible if a refresh fails; with nothing saved, an error and a retry button are shown.

---

## `src/components/page/NewsDetail.tsx`

The `/stories/:id` page: one card holding the story (**Read article**, **Open on Hacker News**), the text of a text post, and comments, 20 top-level threads at a time. A job post shows **View job post** and no comments. A two-button `Segmented` control beside **Copy link** switches the post and comment text between a reading width and the full card (`brewlens_story_width` in localStorage, `data-width` on the card; hidden below `md`). `SkeletonStory` is its loading state. Read only.

## `src/components/ui/CommentThread.tsx`

One comment and its replies. Two levels open at once, with at most three replies to a comment; a `+N show` link reveals the next two levels (N counts everything below) or the remaining replies (N counts those). A comment with replies has a `hide (−)` button beside the author; collapsed, it moves below as a `+N show` link. Pointing at or focusing it highlights the line beside the replies. Replies indent four levels; deeper ones name who they answer. Top-level threads are paged by `NewsDetail`, 20 at a time.

---

## `src/components/page/CaskDetail.tsx` & `FormulaeDetail.tsx`

Detail pages for individual packages. Both:
- Extract `token` and `type` from the URL path
- Fetch individual item data via `useBrewData(type, specificUrl)`
- Display install analytics (30d / 90d / 365d) from `item.raw.analytics`
- Show source code link if `getSourceCodeStatus` returns `verified: true`
- Copy-to-clipboard for install command and API URL

---

## `src/components/ui/Pagination.tsx`

Pagination controls with page jump and items-per-page selector.

- Shows a sliding window of ±2 pages around the current page
- "Go to" form for jumping to arbitrary pages
- Items per page: 12 / 24 / 48

---

## `src/components/ui/SearchIndexModal.tsx`

A-Z character grid for jumping to alphabetical sections of the list. Generates A–Z plus `#` for non-alphabetic entries.

---
*Updated: Nov 29, 2026*
