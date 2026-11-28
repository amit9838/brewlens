/**
 * @file InstallCommand.tsx
 * Terminal-style pill with a package's install command and a Copy button.
 * Used by the detail pages and, in its `subtle` form, Discover's featured card.
 */
import { Copy } from 'lucide-react';
import { useCopy } from '../../hooks/useCopy';
import { cn } from '../../lib/utils';

export function InstallCommand({ command, subtle = false }: { command: string; subtle?: boolean }) {
    const { copy, isCopied } = useCopy();
    return (
        <div className={cn(
            'flex h-[52px] max-w-full items-center gap-2.5 rounded-full py-0 pl-[18px] pr-1.5',
            subtle ? 'border border-line bg-raised/70 text-ink backdrop-blur-md' : 'bg-term text-white',
        )}>
            <span className={cn('font-mono', subtle ? 'text-muted' : 'text-[#6EE7B7]')}>$</span>
            <code className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[15px]">{command}</code>
            <button
                type="button"
                onClick={() => copy(command)}
                aria-label="Copy install command"
                className={cn(
                    'flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-0 px-4 text-sm font-bold transition active:scale-[0.97]',
                    subtle ? 'bg-chip text-ink hover:bg-line-strong' : 'bg-accent text-[#111114] hover:bg-emerald-400',
                )}
            >
                <Copy size={16} />{isCopied(command) ? 'Copied' : 'Copy'}
            </button>
        </div>
    );
}
