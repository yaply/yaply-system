import { motion } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';

interface CommentActionsProps {
    commentId: number;
}

export const CommentActions = ({ commentId }: CommentActionsProps) => {
    const [activeDropdown, setActiveDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setActiveDropdown(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    return (
        <div className="relative comment-actions" ref={dropdownRef}>
            <button 
                className="text-gray-400 hover:text-gray-600 transition-all px-2"
                onClick={() => setActiveDropdown(!activeDropdown)}
            >
                •••
            </button>
            {activeDropdown && (
                <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute right-0 top-6 bg-white border rounded-lg shadow-lg py-1 min-w-[120px] z-10"
                >
                    <button className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                        Report
                    </button>
                    <button className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                        Copy Link
                    </button>
                </motion.div>
            )}
        </div>
    );
};