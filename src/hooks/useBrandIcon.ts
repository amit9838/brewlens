/**
 * @file useBrandIcon.ts
 * A package's Simple Icons marks, looked up once and then served from the cache.
 */
import { useQuery } from '@tanstack/react-query';
import { fetchBrandIcon, fetchFallbackIcon, type BrandIcon } from '../lib/simpleIcons';

const DAY = 1000 * 60 * 60 * 24;

function useIconQuery(
    kind: 'upgrade' | 'fallback', name: string, homepage: string | undefined, enabled: boolean,
) {
    const { data } = useQuery({
        queryKey: ['brandIcon', kind, name, homepage],
        queryFn: (): Promise<BrandIcon | null> =>
            (kind === 'upgrade' ? fetchBrandIcon : fetchFallbackIcon)(name, homepage!),
        enabled: enabled && !!homepage,
        // Logos change rarely. A miss is checked again sooner, so new matches show up.
        staleTime: (query) => (query.state.data ? 7 * DAY : DAY),
        retry: false,
    });
    return data ?? null;
}

/**
 * The upgrade over the favicon.
 * @returns the cached or fetched `BrandIcon`, or `null` when there is none (yet)
 */
export function useBrandIcon(name: string, homepage: string | undefined) {
    return useIconQuery('upgrade', name, homepage, true);
}

/**
 * The stand-in for a favicon.
 * @param needed - True once the package turns out to have no usable favicon
 */
export function useFallbackIcon(name: string, homepage: string | undefined, needed: boolean) {
    return useIconQuery('fallback', name, homepage, needed);
}
