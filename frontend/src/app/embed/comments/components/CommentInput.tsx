import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { FormattingToolbar } from './FormattingToolbar';

interface CommentInputProps {
    onSubmit: (text: string, parentId?: number | null) => void;
    insertFormat: (format: string, parentId?: number | null) => void;
}

export const CommentInput = ({ onSubmit, insertFormat }: CommentInputProps) => {
    const [isTextareaFocused, setIsTextareaFocused] = useState(false);
    const [newComment, setNewComment] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComment.trim()) return;
        
        onSubmit(newComment, null);
        setNewComment('');
        setIsTextareaFocused(false);
    };
    
    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        // Submit on Shift+Enter
        if (e.key === 'Enter' && e.shiftKey) {
            handleSubmit(e);
        }
        // Cancel on Escape
        else if (e.key === 'Escape') {
            e.preventDefault();
            setIsTextareaFocused(false);
            setNewComment('');
        }
    };
    
    // Add this handler to sync the textarea value with React state
    const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
        const textarea = e.target as HTMLTextAreaElement;
        setNewComment(textarea.value);
    };
    
    return (
        <form onSubmit={handleSubmit} className="mb-8 bg-gray-50 p-2 sm:p-4 rounded-lg shadow-sm w-full">
            <div className="flex items-start gap-2 sm:gap-3 w-full">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 font-semibold text-sm sm:text-base">CU</span>
                </div>
                <div className="flex-1 min-w-0">
                    <div className="relative">
                        <textarea
                            id="mainTextarea"
                            ref={textareaRef}
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            onInput={handleInput} // Add this handler to catch synthetic events
                            onFocus={() => setIsTextareaFocused(true)}
                            onKeyDown={handleKeyDown}
                            className={`w-full p-2 sm:p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 
                            focus:border-transparent resize-none transition-all duration-200 text-sm sm:text-base
                            text-gray-800 placeholder-gray-400
                            ${isTextareaFocused ? 'min-h-[100px] sm:min-h-[120px]' : 'min-h-[40px] sm:min-h-[60px]'}`}
                            placeholder="Write a comment..."
                            maxLength={1000}
                        />
                        {isTextareaFocused && (
                            <div className="absolute bottom-2 right-2 text-xs text-gray-400">
                                {newComment.length}/1000
                            </div>
                        )}
                    </div>
                    
                    <FormattingToolbar 
                        isVisible={isTextareaFocused} 
                        insertFormat={insertFormat}
                        parentId={null} // This is a top-level comment, so parentId is null
                    />
                    
                    <motion.div 
                        initial={false}
                        animate={{ 
                            height: isTextareaFocused ? 'auto' : 0,
                            opacity: isTextareaFocused ? 1 : 0
                        }}
                        className="overflow-hidden"
                    >
                        <div className="flex justify-between pt-2 gap-2">
                            {/* Add keyboard shortcut hint */}
                            <div className="text-xs text-gray-500 flex items-center">
                                <span className="hidden sm:inline">Press </span>
                                <kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-gray-100 border border-gray-300 rounded">Shift</kbd>
                                <span className="hidden sm:inline">+</span>
                                <kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-gray-100 border border-gray-300 rounded">Enter</kbd>
                                <span className="hidden sm:inline"> to submit</span>
                            </div>

                            <div className="flex gap-2">
                                <button 
                                    type="button"
                                    onClick={() => {
                                        setIsTextareaFocused(false);
                                        setNewComment('');
                                    }}
                                    className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium text-sm"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit"
                                    className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                    disabled={!newComment.trim()}
                                >
                                    Post Comment
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        </form>
    );
};