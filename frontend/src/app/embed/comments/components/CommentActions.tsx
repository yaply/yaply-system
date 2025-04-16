import { motion } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface CommentActionsProps {
    commentId: number;
}

export const CommentActions = ({ commentId }: CommentActionsProps) => {
    const [activeDropdown, setActiveDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });
    
    // Calculate position when dropdown opens
    useEffect(() => {
        if (activeDropdown && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            setDropdownPosition({
                top: rect.bottom + window.scrollY,
                left: rect.right - 80 + window.scrollX // 120px is min-width of dropdown
            });
        }
    }, [activeDropdown]);
    
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node) &&
                buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
                setActiveDropdown(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    return (
        <div className="comment-actions">
            <button 
                ref={buttonRef}
                className="text-gray-400 hover:text-gray-600 transition-all px-2"
                onClick={() => setActiveDropdown(!activeDropdown)}
            >
                •••
            </button>
            
            {activeDropdown && typeof window !== 'undefined' && createPortal(
                <motion.div 
                    ref={dropdownRef}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute bg-white border rounded-lg shadow-lg py-1 z-50"
                    style={{ 
                        top: `${dropdownPosition.top}px`,
                        left: `${dropdownPosition.left}px`,
                    }}
                >
                    <button className="block text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                        Report
                    </button>
                    <button className="block text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                        Copy Link
                    </button>
                    <button className="block text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                        Share
                    </button>
                </motion.div>,
                document.body // Render to document.body to avoid clipping
            )}
        </div>
    );
};