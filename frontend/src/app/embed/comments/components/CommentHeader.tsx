import { motion } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';

interface CommentHeaderProps {
    commentCount: number;
    sortBy: string;
    setSortBy: (sort: string) => void;
}

export const CommentHeader = ({ commentCount, sortBy, setSortBy }: CommentHeaderProps) => {
    const [isSortOpen, setIsSortOpen] = useState(false);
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

    return (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-2">
            <h2 className="text-lg sm:text-xl font-semibold text-gray-800">
                {commentCount} {commentCount === 1 ? 'Comment' : 'Comments'}
            </h2>
            <div className="relative w-full sm:w-auto" ref={sortRef}>
                <button
                    type="button"
                    onClick={() => setIsSortOpen(!isSortOpen)}
                    className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors border sm:border-0 rounded"
                >
                    <span className="font-medium">Sort by: </span>
                    <span>{
                        sortBy === 'newest' ? 'Newest' :
                        sortBy === 'oldest' ? 'Oldest' :
                        'Most Popular'
                    }</span>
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
                        className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg py-1 z-20 border"
                    >
                        {[
                            { value: 'newest', label: 'Newest First' },
                            { value: 'oldest', label: 'Oldest First' },
                            { value: 'best', label: 'Most Popular' }
                        ].map((option) => (
                            <button
                                key={option.value}
                                className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${
                                    sortBy === option.value ? 'text-blue-500 font-medium' : 'text-gray-700'
                                }`}
                                onClick={() => {
                                    setSortBy(option.value);
                                    setIsSortOpen(false);
                                }}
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
        </div>
    );
};