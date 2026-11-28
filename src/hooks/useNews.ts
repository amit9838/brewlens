/**
 * @file useNews.ts
 * React Query wrapper for one news feed. Each feed is its own query, so only the
 * open tab is fetched and a failed request affects only its tab.
 */
import { useQuery } from '@tanstack/react-query';
import { fetchNews } from '../lib/news';
import type { NewsFeed } from '../types';

export function useNews(feed: NewsFeed) {
    return useQuery({
        queryKey: ['news', feed],
        queryFn: ({ signal }) => fetchNews(feed, signal),
        staleTime: 1000 * 60 * 30,
    });
}
