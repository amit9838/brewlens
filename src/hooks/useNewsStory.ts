/**
 * @file useNewsStory.ts
 * React Query wrapper for one story and its comments. The key is separate from the
 * news lists, so discussions aren't saved to IndexedDB.
 */
import { useQuery } from '@tanstack/react-query';
import { fetchStory } from '../lib/news';

/** `data` is `null` when there is no story with that ID. */
export function useNewsStory(id: string) {
    return useQuery({
        queryKey: ['news-story', id],
        queryFn: ({ signal }) => fetchStory(id, signal),
        staleTime: 1000 * 60 * 5,
    });
}
