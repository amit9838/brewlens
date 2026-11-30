/**
 * @file Dropdown.tsx
 * Button (a ghost pill by default) that opens a menu to pick one value, with an optional line of help
 * under each option. Follows the listbox keyboard pattern: arrows, Home and End
 * move, Enter or Space picks, Escape or Tab closes.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { PillButton } from './kit';

interface DropdownProps<T extends string> {
    value: T;
    onChange: (v: T) => void;
    options: { value: T; label: string; description?: string }[];
    /** Accessible name, e.g. "Sort stories" */
    label: string;
    /** Shown before the selected label */
    icon?: ReactNode;
    className?: string;
    /** `outline` is the secondary button, for a dropdown that is a main control */
    variant?: 'ghost' | 'outline';
    /** `box` is a rounded rectangle, to sit beside form fields */
    shape?: 'pill' | 'box';
    /** The menu opens aligned to the button's left edge; override it for a button on the right. */
    menuClassName?: string;
}

export function Dropdown<T extends string>({ value, onChange, options, label, icon, className, variant = 'ghost', shape = 'pill', menuClassName }: DropdownProps<T>) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const listId = useId();
    const selected = options.find((o) => o.value === value);
    const box = shape === 'box';

    // On open, move focus to the selected option and close on a press outside.
    useEffect(() => {
        if (!open) return;
        listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
        const onPointerDown = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [open]);

    const close = () => {
        setOpen(false);
        buttonRef.current?.focus();
    };

    const pick = (v: T) => {
        onChange(v);
        close();
    };

    const onListKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
        // Closing puts focus back on the button, so Tab then moves on from there.
        if (e.key === 'Tab') return close();

        const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'));
        const at = items.indexOf(document.activeElement as HTMLElement);
        const moves: Record<string, number> = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 };

        if (e.key in moves) {
            items[Math.max(0, Math.min(items.length - 1, moves[e.key]))]?.focus();
        } else if (e.key === 'Enter' || e.key === ' ') {
            if (options[at]) pick(options[at].value);
        } else if (e.key === 'Escape') {
            e.stopPropagation();
            close();
        } else {
            return;
        }
        e.preventDefault();
    };

    return (
        <div ref={rootRef} className={cn('relative', className)}>
            <PillButton
                ref={buttonRef}
                variant={variant}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                aria-label={`${label}: ${selected?.label ?? ''}`}
                onClick={() => (open ? close() : setOpen(true))}
                onKeyDown={(e) => {
                    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
                    e.preventDefault();
                    setOpen(true);
                }}
                className={cn('px-4', box && 'rounded-xl text-sm', open && (variant === 'ghost' ? 'bg-chip' : 'bg-surface'))}
            >
                {icon}
                {selected?.label}
                <ChevronDown size={16} aria-hidden="true" className={cn('text-muted transition-transform', open && 'rotate-180')} />
            </PillButton>

            {open && (
                <ul
                    ref={listRef}
                    id={listId}
                    role="listbox"
                    aria-label={label}
                    onKeyDown={onListKeyDown}
                    className={cn(
                        'absolute top-full left-0 z-20 m-0 mt-2 flex w-60 list-none flex-col gap-0.5 rounded-[20px] border border-line bg-raised p-1.5 shadow-pop',
                        box && 'rounded-xl',
                        menuClassName,
                    )}
                >
                    {options.map((o) => {
                        const active = o.value === value;
                        return (
                            <li
                                key={o.value}
                                role="option"
                                aria-selected={active}
                                tabIndex={-1}
                                onClick={() => pick(o.value)}
                                onPointerEnter={(e) => e.currentTarget.focus()}
                                className={cn(
                                    'flex cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 focus:bg-chip focus-visible:-outline-offset-2',
                                    box && 'rounded-lg',
                                    active && 'bg-accent-soft focus:bg-accent-tint',
                                )}
                            >
                                <span className="min-w-0 flex-1">
                                    <span className={cn('block text-sm font-bold', active && 'text-accent-ink')}>{o.label}</span>
                                    {o.description && <span className="block text-xs text-muted">{o.description}</span>}
                                </span>
                                <Check size={16} strokeWidth={2.5} aria-hidden="true" className={cn('shrink-0 text-accent-ink', !active && 'invisible')} />
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
