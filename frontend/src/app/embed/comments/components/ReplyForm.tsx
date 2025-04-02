import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FormattingToolbar } from './FormattingToolbar';

interface ReplyFormProps {
    commentId: number;
    onSubmit: (text: string) => void;
    onCancel: () => void;
    insertFormat: (format: string, isReply?: boolean) => void;
}

export const ReplyForm = ({ commentId, onSubmit, onCancel, insertFormat }: ReplyFormProps) => {
    const [replyText, setReplyText] = useState('');
    const [isReplyTextareaFocused, setIsReplyTextareaFocused] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.focus();
        }
    }, []);
    
    const handleSubmit = () => {
        if (!replyText.trim()) return;
        onSubmit(replyText);
        setReplyText('');
    };
    
    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        // Submit on Shift+Enter
        if (e.key === 'Enter' && e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
        // Cancel on Escape
        else if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
        }
    };
    
    return (
        <div className="mt-4 w-full" style={{ maxWidth: '100%', boxSizing: 'border-box' }}>
            <div className="flex items-start gap-2 sm:gap-3" style={{ maxWidth: '100%', flexWrap: 'nowrap' }}>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 font-semibold text-sm sm:text-base">CU</span>
                </div>
                <div className="flex-1" style={{ minWidth: 0, maxWidth: '100%' }}>
                    <div className="relative w-full" style={{ maxWidth: '100%' }}>
                        <textarea
                            id={`replyTextarea-${commentId}`}
                            ref={textareaRef}
                            autoFocus
                            placeholder="Write a reply..."
                            className="w-full p-2 sm:p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 
                            focus:border-transparent resize-none text-sm sm:text-base
                            text-gray-800 placeholder-gray-400
                            min-h-[80px]"
                            style={{ 
                                width: '100%', 
                                maxWidth: '100%', 
                                boxSizing: 'border-box',
                                overflowWrap: 'break-word',
                                wordWrap: 'break-word'
                            }}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            onFocus={() => setIsReplyTextareaFocused(true)}
                            onKeyDown={handleKeyDown}
                            maxLength={1000}
                        />
                        {isReplyTextareaFocused && (
                            <div className="absolute bottom-2 right-2 text-xs text-gray-400">
                                {replyText.length}/1000
                            </div>
                        )}
                    </div>

                    <FormattingToolbar 
                        isVisible={isReplyTextareaFocused} 
                        insertFormat={insertFormat}
                        isReply={true}
                    />

                    <div className="flex justify-between pt-2 gap-2" style={{ flexWrap: 'wrap' }}>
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
                                onClick={onCancel}
                                className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium text-sm"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={handleSubmit}
                                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors 
                                font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                disabled={!replyText.trim()}
                            >
                                Reply
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};