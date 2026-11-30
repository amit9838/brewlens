/**
 * @file AppIcon.tsx
 * Rounded app tile. Shows the package's Simple Icons mark when one is known
 * (`useBrandIcon`), else its favicon. Without a usable favicon it shows the
 * fallback mark (`useFallbackIcon`), else a coloured letter tile (colour is
 * derived from the token so it is stable). Y Combinator sites (Hacker News
 * posts) always show the bundled YC logo.
 */
import { memo, useEffect, useState } from 'react';
import { hostName, tileColor, tileLetters } from '../../lib/format';
import { isDarkMonochrome } from '../../lib/iconTone';
import { useIsDark } from '../../hooks/useIsDark';
import { useBrandIcon, useFallbackIcon } from '../../hooks/useBrandIcon';
import { BrandLogo } from './BrandLogo';
import ycLogo from '../../assets/yc-logo.png';

/**
 * For a site without a favicon, Google's service answers with a 16px globe. It
 * still loads as an image, so it is told apart by size.
 */
const PLACEHOLDER_SIZE = 16;

interface AppIconProps {
    name: string;
    homepage?: string;
    size?: number;
    className?: string;
    shadow?: boolean;
    /** Corner radius of the tile in px; the default suits list and card sizes. */
    radius?: number;
    /** Let the favicon sit directly on the surrounding card (no tile fill, ring or shadow). */
    blend?: boolean;
    /** A round tile, with more margin around the favicon. */
    plate?: boolean;
}

export const AppIcon = memo(({ name, homepage, size = 56, className = '', shadow = false, blend = false, radius, plate = false }: AppIconProps) => {
    const isYC = /(^|\.)ycombinator\.com$/.test(hostName(homepage ?? ''));
    const url = isYC ? ycLogo : homepage
        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(homepage)}&sz=128`
        : null;
    // The URL that failed, so a tile reused for another package tries again.
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const isDark = useIsDark();
    // No lookup for YC: its logo is already here.
    const brand = useBrandIcon(name, isYC ? undefined : homepage);
    // GitHub's favicon is a small mark on a white square, so it counts as unusable.
    const noFavicon = !url || failedUrl === url || hostName(homepage ?? '') === 'github.com';
    const fallback = useFallbackIcon(name, homepage, noFavicon && !brand);
    const mark = brand ?? (noFavicon ? fallback : null);
    // Dark theme only: flag dark, near-monochrome logos (e.g. black GitHub mark) so we can lighten them.
    const [darkMark, setDarkMark] = useState(false);
    useEffect(() => {
        if (!isDark || !url || noFavicon || isYC) return;
        let live = true;
        isDarkMonochrome(url).then((v) => live && setDarkMark(v));
        return () => { live = false; };
    }, [isDark, url, noFavicon, isYC]);
    const base: React.CSSProperties = {
        width: size,
        height: size,
        borderRadius: plate ? '50%' : radius ?? '0.5rem',
        boxShadow: shadow && !blend ? '0 12px 32px rgba(17,17,20,0.18)' : undefined,
    };

    const tile = `flex shrink-0 items-center justify-center overflow-hidden ${blend ? '' : 'bg-raised ring-1 ring-line-strong'} ${className}`;

    // A circle needs more margin than a square, so corners aren't cut off.
    const markSize = size * (plate ? 0.72 : 0.8);

    if (mark) {
        return (
            <div aria-hidden="true" className={tile} style={base}>
                <BrandLogo icon={mark} size={markSize} />
            </div>
        );
    }

    if (noFavicon) {
        return (
            <div
                aria-hidden="true"
                className={`flex shrink-0 select-none items-center justify-center font-extrabold text-white ${className}`}
                style={{ ...base, background: tileColor(name), fontSize: size * 0.42 }}
            >
                {tileLetters(name)}
            </div>
        );
    }

    return (
        <div aria-hidden="true" className={tile} style={base}>
            <img
                src={url}
                alt=""
                loading="lazy"
                decoding="async"
                onLoad={(e) => { if (e.currentTarget.naturalWidth <= PLACEHOLDER_SIZE) setFailedUrl(url); }}
                onError={() => setFailedUrl(url)}
                className="object-contain"
                style={{
                    width: markSize,
                    height: markSize,
                    borderRadius: '0.3rem',
                    filter: isDark && darkMark ? 'invert(1)' : undefined,
                }}
            />
        </div>
    );
});
