import { motion } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';
import { ThemeToggleButton } from './ThemeToggleButton';

interface CommentHeaderProps {
    commentCount: number;
    sortBy: string;
    setSortBy: (sort: string) => void;
    onSortChange?: () => void; // Optional callback for parent component
}

export const CommentHeader = ({ 
    commentCount, 
    sortBy, 
    setSortBy,
    onSortChange 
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
            setAnimateSortChange(true);
            setSortBy(newSort);
            
            if (onSortChange) {
                onSortChange();
            }
            
            // Reset animation state
            setTimeout(() => {
                setAnimateSortChange(false);
            }, 500); // Duration should match your CSS transition
        }
        setIsSortOpen(false);
    };

    return (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-2">
            <h2 className="text-lg sm:text-xl font-semibold text-text-primary">
                {commentCount} {commentCount === 1 ? 'Comment' : 'Comments'}
            </h2>
            <ThemeToggleButton />
            <div className="relative w-full sm:w-auto" ref={sortRef}>
                <button
                    type="button"
                    onClick={() => setIsSortOpen(!isSortOpen)}
                    className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2 px-3 py-2 text-sm text-text-secondary hover:text-text-primary transition-colors border border-border sm:border-0 rounded"
                    aria-expanded={isSortOpen}
                    aria-haspopup="listbox"
                >
                    <span className="font-medium">Sort by: </span>
                    <motion.span 
                        key={sortBy}
                        initial={{ opacity: 0, y: -10 }} 
                        animate={{ opacity: 1, y: 0 }}
                        className="text-primary"
                    >
                        {sortBy === 'newest' ? 'Newest' :
                         sortBy === 'oldest' ? 'Oldest' :
                         'Most Popular'}
                    </motion.span>
                    <svg
                        className={`w-4 h-4 transition-transform duration-200 ${isSortOpen ? 'rotate-180' : ''}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 9l-7 7-7-7"
                        />
                    </svg>
                </button>
                
                {isSortOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute right-0 mt-1 w-48 bg-foreground border border-border rounded-lg shadow-lg py-1 z-20"
                        role="listbox"
                    >
                        {[
                            { value: 'newest', label: 'Newest First' },
                            { value: 'oldest', label: 'Oldest First' },
                            { value: 'best', label: 'Most Popular' }
                        ].map((option) => (
                            <button
                                key={option.value}
                                className={`w-full text-left px-4 py-2 text-sm hover:bg-foreground-hover flex items-center justify-between ${
                                    sortBy === option.value ? 'text-primary font-medium' : 'text-text-primary'
                                }`}
                                onClick={() => handleSortChange(option.value)}
                                role="option"
                                aria-selected={sortBy === option.value}
                            >
                                {option.label}
                                {sortBy === option.value && (
                                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                )}
                            </button>
                        ))}
                    </motion.div>
                )}
            </div>

            {/* Export animation class for parent component to use */}
            <style jsx global>{`
                .comments-transition-enter {
                    opacity: 0;
                    transform: translateY(10px);
                }
                .comments-transition-enter-active {
                    opacity: 1;
                    transform: translateY(0);
                    transition: opacity 0.3s, transform 0.3s;
                }
                .comments-transition-exit {
                    opacity: 1;
                }
                .comments-transition-exit-active {
                    opacity: 0;
                    transform: translateY(-10px);
                    transition: opacity 0.3s, transform 0.3s;
                }
                .sort-change-flash {
                    animation: sort-change-flash-animation 0.5s ease-out;
                }
                @keyframes sort-change-flash-animation {
                    0% { background-color: rgba(219, 234, 254, 0.5); }
                    100% { background-color: transparent; }
                }
            `}</style>
            
            {/* Add a flag to parent component to know when sorting is changing */}
            {animateSortChange && <div id="sort-changing" className="hidden" />}
        </div>
    );
};