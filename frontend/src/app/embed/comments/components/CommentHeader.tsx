import { motion, AnimatePresence } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';
import { ThemeToggleButton } from './ThemeToggleButton'; // Assuming this is correctly styled

interface CommentHeaderProps {
    commentCount: number;
    sortBy: string;
    setSortBy: (sort: string) => void;
    onSortChange?: () => void; // Optional callback for parent component
    defaultTheme: string;
}

export const CommentHeader = ({
    commentCount,
    sortBy,
    setSortBy,
    onSortChange,
    defaultTheme,
}: CommentHeaderProps) => {
    const [isSortOpen, setIsSortOpen] = useState(false);
    const [animateSortChange, setAnimateSortChange] = useState(false);
    const sortRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (sortRef.current && !sortRef.current.contains(event.target as Node)) {
                setIsSortOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleSortChange = (newSort: string) => {
        if (newSort !== sortBy) {
            setAnimateSortChange(true); // Trigger animation flag
            setSortBy(newSort);

            if (onSortChange) {
                onSortChange(); // Call parent's onSortChange if provided
            }

            setTimeout(() => {
                setAnimateSortChange(false);
            }, 500); // Adjust if your sort animation is different
        }
        setIsSortOpen(false); // Close dropdown
    };

    const sortOptions = [
        { value: 'newest', label: 'Newest First' },
        { value: 'oldest', label: 'Oldest First' },
        { value: 'best', label: 'Most Popular' }
    ];

    const currentSortLabel = sortOptions.find(opt => opt.value === sortBy)?.label || 'Sort by';

    return (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-y-3 sm:gap-x-4">
            {/* Comment Count */}
            <h2 className="text-lg sm:text-xl font-semibold text-text-primary order-1 sm:order-none">
                {commentCount} {commentCount === 1 ? 'Comment' : 'Comments'}
            </h2>

            {/* Actions Group */}
            <div className="flex items-center gap-x-2 sm:gap-x-3 order-2 sm:order-none w-full sm:w-auto">
                <ThemeToggleButton defaultTheme={defaultTheme} />

                {/* Sort By Dropdown */}
                <div className="relative w-full sm:w-auto flex-grow sm:flex-grow-0" ref={sortRef}>
                    <button
                        type="button"
                        onClick={() => setIsSortOpen(!isSortOpen)}
                        className="w-full sm:w-auto flex items-center justify-between gap-2 px-3 py-2 text-sm bg-transparent hover:bg-foreground-hover border border-border rounded-md text-text-secondary hover:text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-1 focus:ring-offset-background transition-colors"
                        aria-expanded={isSortOpen}
                        aria-haspopup="listbox"
                        aria-label={`Sort by ${currentSortLabel}`}
                    >
                        <span className="font-medium">Sort by:</span>
                        <span className="text-text-primary">{currentSortLabel}</span>
                        <svg
                            className={`w-4 h-4 transition-transform duration-200 ${
                                isSortOpen ? 'rotate-180' : ''
                            }`}
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path
                                fillRule="evenodd"
                                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                clipRule="evenodd"
                            />
                        </svg>
                    </button>

                    <AnimatePresence>
                        {isSortOpen && (
                            <motion.div
                                initial={{ opacity: 0, y: -5 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -5 }}
                                transition={{ duration: 0.15 }}
                                className="absolute right-0 mt-1.5 w-full min-w-[180px] sm:w-48 bg-popover border border-popover-border rounded-md shadow-lg py-1 z-20 focus:outline-none"
                                role="listbox"
                            >
                                {sortOptions.map((option) => (
                                    <button
                                        key={option.value}
                                        className={`w-full text-left px-3.5 py-2 text-sm flex items-center justify-between transition-colors ${
                                            sortBy === option.value
                                                ? 'bg-primary-highlight text-primary font-semibold'
                                                : 'text-text-primary hover:bg-foreground-hover'
                                        }`}
                                        onClick={() => handleSortChange(option.value)}
                                        role="option"
                                        aria-selected={sortBy === option.value}
                                    >
                                        {option.label}
                                        {sortBy === option.value && (
                                            <svg
                                                className="w-4 h-4 text-primary"
                                                viewBox="0 0 20 20"
                                                fill="currentColor"
                                                aria-hidden="true"
                                            >
                                                <path
                                                    fillRule="evenodd"
                                                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                    clipRule="evenodd"
                                                />
                                            </svg>
                                        )}
                                    </button>
                                ))}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            <style jsx global>{`
                /* ENTER animation: Simple fade and slide up, NO flash */
                .comments-transition-enter {
                    opacity: 0;
                    transform: translateY(15px); /* Start slightly down */
                }
                .comments-transition-enter-active {
                    opacity: 1;
                    transform: translateY(0);
                    transition: opacity 5s ease-out, transform 5s ease-out; /* Very long */
                    background-color: red !important; /* Very obvious */
                }

                /* EXIT animation: Includes a background flash on the item itself */
                .comments-transition-exit {
                    /* Initial state of the item before exit animation starts */
                    opacity: 1;
                    transform: translateY(0);
                    /* Assuming comments have a default background, or this will flash over transparent */
                }
                .comments-transition-exit-active {
                    animation: none; /* Disable keyframe for a moment */
                    opacity: 0;
                    transform: scale(0.1);
                    transition: opacity 5s ease-in, transform 5s ease-in; /* Very long */
                    background-color: blue !important; /* Very obvious */
                }

                @keyframes comment-exit-with-flash {
                    0% {
                        opacity: 1;
                        transform: translateY(0);
                        background-color: rgba(var(--color-primary-highlight-rgb), 0.3); /* Flash starts */
                    }
                    60% { /* Point where flash is visible, and item starts to fade/move */
                        opacity: 0.7;
                        transform: translateY(-5px); /* Optional: slight upward movement */
                        background-color: rgba(var(--color-primary-highlight-rgb), 0.2); /* Flash can also fade */
                    }
                    100% {
                        opacity: 0;
                        transform: translateY(-10px); /* Completes upward movement */
                        background-color: rgba(var(--color-primary-highlight-rgb), 0); /* Flash fully faded */
                    }
                }

                /* The old .sort-change-flash and its keyframes are completely removed. */
                /* The flash effect is now part of the comment-exit-with-flash animation. */
            `}</style>

            {animateSortChange && <div id="sort-changing" className="hidden" />}
        </div>
    );
};