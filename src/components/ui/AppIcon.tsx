/**
 * @file AppIcon.tsx
 * Rounded app tile. Shows the package favicon when one loads, otherwise a
 * coloured letter tile (colour is derived from the token so it is stable).
 * GitHub homepages get the built-in GitHub mark, which follows the theme.
 */
import { memo, useEffect, useState } from 'react';
import { hostName, tileColor, tileLetters } from '../../lib/format';
import { isDarkMonochrome } from '../../lib/iconTone';
import { useIsDark } from '../../hooks/useIsDark';
import { GitHubLogo } from './GitHubLogo';

const loaded = new Map<string, boolean>();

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
    const isGitHub = !!homepage && hostName(homepage) === 'github.com';
    const url = homepage && !isGitHub
        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(homepage)}&sz=128`
        : null;
    const [failed, setFailed] = useState(!url);
    const isDark = useIsDark();
    // Dark theme only: flag dark, near-monochrome logos (e.g. black GitHub mark) so we can lighten them.
    const [darkMark, setDarkMark] = useState(false);
    useEffect(() => {
        if (!isDark || !url) return;
        let live = true;
        isDarkMonochrome(url).then((v) => live && setDarkMark(v));
        return () => { live = false; };
    }, [isDark, url]);
    const base: React.CSSProperties = {
        width: size,
        height: size,
        borderRadius: plate ? '50%' : radius ?? '0.5rem',
        boxShadow: shadow && !blend ? '0 12px 32px rgba(17,17,20,0.18)' : undefined,
    };

    const tile = `flex shrink-0 items-center justify-center overflow-hidden ${blend ? '' : 'bg-raised ring-1 ring-line-strong'} ${className}`;

    // A circle needs more margin than a square, so corners aren't cut off.
    const markSize = size * (plate ? 0.72 : 0.8);

    if (isGitHub) {
        return (
            <div aria-hidden="true" className={tile} style={base}>
                <GitHubLogo size={markSize} className="shrink-0 text-ink" />
            </div>
        );
    }

    if (failed || !url) {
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
                onLoad={() => loaded.set(url, true)}
                onError={() => setFailed(true)}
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
