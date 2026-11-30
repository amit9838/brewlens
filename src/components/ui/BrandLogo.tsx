/**
 * @file BrandLogo.tsx
 * A Simple Icons mark in its brand colour. Colours that would vanish into the
 * current theme (near black on dark, near white on light) use the text colour.
 */
import type { BrandIcon } from '../../lib/simpleIcons';
import { luminance } from '../../lib/format';
import { useIsDark } from '../../hooks/useIsDark';

export function BrandLogo({ icon, size }: { icon: BrandIcon; size: number }) {
    const isDark = useIsDark();
    const light = luminance(icon.color);
    const faint = isDark ? light < 0.25 : light > 0.8;
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill={faint ? 'currentColor' : icon.color} className="shrink-0 text-ink">
            <path d={icon.path} />
        </svg>
    );
}
