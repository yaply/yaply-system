import { useEffect, useCallback } from 'react';

interface KeyboardShortcutsProps {
    onReply?: () => void;
    onEdit?: () => void;
    onCollapse?: () => void;
    onCancel?: () => void;
    onNextComment?: () => void;
    onPrevComment?: () => void;
    isEditing?: boolean;
    isReplying?: boolean;
    isAuthor?: boolean;
    onNextReply?: () => void;
    onPrevReply?: () => void;
    hasReplies?: boolean;
}

export const useKeyboardShortcuts = ({
    onReply,
    onEdit,
    onCollapse,
    onCancel,
    onNextComment,
    onPrevComment,
    isEditing,
    isReplying,
    isAuthor,
    onNextReply,
    onPrevReply,
    hasReplies = false,
}: KeyboardShortcutsProps) => {
    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        // Don't trigger shortcuts if user is typing in input/textarea
        if (
            e.target instanceof HTMLInputElement || 
            e.target instanceof HTMLTextAreaElement
        ) {
            // Only handle Escape for inputs
            if (e.key === 'Escape' && (isEditing || isReplying)) {
                e.preventDefault();
                onCancel?.();
            }
            return;
        }

        // Handle other shortcuts
        switch (e.key.toLowerCase()) {
            case 'j':
                e.preventDefault();
                onNextComment?.();
                break;
            case 'k':
                e.preventDefault();
                onPrevComment?.();
                break;
            case 'r':
                if (!isEditing && !isReplying) {
                    e.preventDefault();
                    onReply?.();
                }
                break;
            case 'e':
                if (isAuthor && !isEditing && !isReplying) {
                    e.preventDefault();
                    onEdit?.();
                }
                break;
            case 'c':
                if (!isEditing && !isReplying) {
                    e.preventDefault();
                    onCollapse?.();
                }
                break;
            case 'escape':
                if (isEditing || isReplying) {
                    e.preventDefault();
                    onCancel?.();
                }
                break;
            // Add reply navigation shortcuts
            case 'i':
                if (!isEditing && !isReplying && hasReplies && onNextReply) {
                    e.preventDefault();
                    onNextReply();
                }
                break;
            case 'u':
                if (!isEditing && !isReplying && hasReplies && onPrevReply) {
                    e.preventDefault();
                    onPrevReply();
                }
                break;
        }
    }, [
        isEditing, 
        isReplying, 
        isAuthor, 
        onReply, 
        onEdit, 
        onCollapse, 
        onCancel, 
        onNextComment, 
        onPrevComment,
        onNextReply,
        onPrevReply,
        hasReplies
    ]);

    useEffect(() => {
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);
};