import { useEffect, useState } from 'react';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Modal } from './components/ui/Modal';
import { ModalProvider } from './components/contexts/ModalContexts';
import { BookmarksProvider } from './components/contexts/BookmarksContext';
import { RecentlyViewedProvider } from './components/contexts/RecentlyViewedContext';
import { SearchPaletteProvider } from './components/ui/SearchPalette';
import { NavDrawer } from './components/layout/Drawer';
import { Header } from './components/layout/Header';
import { BrewList } from './components/page/BrewList';
import { CaskDetail } from './components/page/CaskDetail';
import Installation from './components/page/Installation';
import FormulaeDetail from './components/page/FormulaeDetail';
import About from './components/page/About';
import Analytics from './components/page/Analytics';
import Discover from './components/page/Discover';
import News from './components/page/News';
import NewsDetail from './components/page/NewsDetail';
import { CACHE_MAX_AGE, persistOptions } from './lib/queryPersister';

// Shared defaults for every query: the Homebrew API itself caches for 10 minutes
// (`cache-control: max-age=600`), so refetching sooner gains nothing.
// `gcTime` matches the persisted cache's max age: a query dropped from memory would
// also be dropped from IndexedDB on the next save.
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 10,
            gcTime: CACHE_MAX_AGE,
            refetchOnWindowFocus: false,
        },
    },
});

function Shell() {
    const [isOpen, setIsOpen] = useState(false);
    const { pathname } = useLocation();

    // Start each page at the top.
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return (
        <div className="min-h-screen bg-canvas font-sans text-ink">
            <div className="mx-auto flex max-w-[1506px] flex-col gap-12 px-[clamp(16px,3vw,48px)] pb-12 pt-6">
                <NavDrawer isOpen={isOpen} onClose={() => setIsOpen(false)} />
                <Header setIsOpen={setIsOpen} isOpen={isOpen} />
                <main className="flex flex-col gap-12">
                    <Routes>
                        <Route path="/" element={<Discover />} />
                        <Route path="/all" element={<BrewList />} />
                        <Route path="/installation" element={<Installation />} />
                        <Route path="/cask/:token" element={<CaskDetail />} />
                        <Route path="/formula/:token" element={<FormulaeDetail />} />
                        <Route path="/about" element={<About />} />
                        <Route path="/analytics" element={<Analytics />} />
                        <Route path="/stories" element={<News />} />
                        <Route path="/stories/:id" element={<NewsDetail />} />
                    </Routes>
                </main>
            </div>
        </div>
    );
}

export default function App() {
    return (
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            <ModalProvider>
                <BookmarksProvider>
                    <RecentlyViewedProvider>
                        <SearchPaletteProvider>
                            <Shell />
                            <Modal />
                        </SearchPaletteProvider>
                    </RecentlyViewedProvider>
                </BookmarksProvider>
            </ModalProvider>
        </PersistQueryClientProvider>
    );
}
