import { motion } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Comment, UserData } from '../types';

interface CommentActionsProps {
    commentId: number;
    commentObj: Comment;
    editingId: number | null;
    setEditingId: (value: number | null) => void;
    userData: UserData | null;
}

export const CommentActions = ({ commentId, commentObj, editingId, setEditingId, userData }: CommentActionsProps) => {
    const [activeDropdown, setActiveDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

    const handleEdit = () => {
        setEditingId(commentId); // Set the commentId as the editingId
    };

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

    const copyLink = () => {
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.delete('highlight');
        currentUrl.searchParams.append('highlight', commentId.toString());
        const url = currentUrl.toString();
        navigator.clipboard.writeText(url).then(() => {
            alert('Link copied to clipboard!');
        }).catch(err => {
            console.error('Failed to copy link: ', err);
        });
    };

    console.log("=============================");
    console.log(userData?.userId);
    console.log(commentObj.commenter_id);
    console.log(commentObj.content);
    console.log(userData?.userId === commentObj.commenter_id);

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
                    <button className="block text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50" onClick={copyLink}>
                        Share
                    </button>
                    {/* Only show "Edit" button if the commenter is the logged-in user */}
                    {userData && commentObj.commenter_id === userData.userId && (
                        <button 
                            className="block text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50" 
                            onClick={handleEdit}
                        >
                            Edit
                        </button>
                    )}
                </motion.div>,
                document.body // Render to document.body to avoid clipping
            )}
        </div>
    );
};
