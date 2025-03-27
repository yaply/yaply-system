'use client';
import { useState, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Comment as CommentType } from './types';
import { CommentHeader } from './components/CommentHeader';
import { CommentInput } from './components/CommentInput';
import { Comment } from './components/Comment';

export default function CommentsEmbed() {
    const [replyingTo, setReplyingTo] = useState<number | null>(null);
    const [replyText, setReplyText] = useState('');
    const [isReplyTextareaFocused, setIsReplyTextareaFocused] = useState(false);
    const [sortBy, setSortBy] = useState('newest');
    const [activeDropdown, setActiveDropdown] = useState<number | null>(null);
    const [comments, setComments] = useState<CommentType[]>([
        {
            id: 1,
            author: "John Doe",
            content: "This is a great article! Thanks for sharing.",
            timestamp: "2 hours ago",
            likes: 5,
            replies: []
        },
        {
            id: 2,
            author: "Jane Smith",
            content: "I have a different perspective on this...",
            timestamp: "1 hour ago",
            likes: 3,
            replies: [
                {
                    id: 3,
                    author: "Bob Johnson",
                    content: "I agree with Jane, actually.",
                    timestamp: "45 minutes ago",
                    likes: 2,
                    replies: [],
                    parentId: 2,
                    level: 1
                }
            ]
        }
    ]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            if (!target.closest('.comment-actions')) {
                setActiveDropdown(null);
            }
        };
    
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSubmit = (text: string, isReply: boolean = false) => {
        if (!text.trim()) return;
    
        if (replyingTo) {
            setComments(prevComments => {
                const findAndAddReply = (comments: CommentType[]): CommentType[] => {
                    return comments.map(c => {
                        // Check if this is the comment to reply to
                        if (c.id === replyingTo) {
                            const newReply: CommentType = {
                                id: Date.now(),
                                author: "Current User",
                                content: text,
                                timestamp: "Just now",
                                likes: 0,
                                replies: [],
                                parentId: c.id,
                                level: (c.level || 0) + 1
                            };
                            return {
                                ...c,
                                replies: [...c.replies, newReply]
                            };
                        }
                        
                        // Check if the reply is in this comment's replies
                        if (c.replies.length > 0) {
                            return {
                                ...c,
                                replies: findAndAddReply(c.replies)
                            };
                        }
                        
                        // Not found in this branch
                        return c;
                    });
                };
                
                return findAndAddReply(prevComments);
            });
            
            setReplyingTo(null);
            setReplyText('');
            setIsReplyTextareaFocused(false);
        } else {
            setComments(prev => [{
                id: Date.now(),
                author: "Current User",
                content: text,
                timestamp: "Just now",
                likes: 0,
                replies: [],
                level: 0
            }, ...prev]);
        }
    };

    const insertFormat = (format: string, isReply: boolean = false) => {
        const textarea = document.querySelector(
            isReply ? `#replyTextarea-${replyingTo}` : '#mainTextarea'
        ) as HTMLTextAreaElement;
        if (!textarea) return;
    
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const text = isReply ? replyText : textarea.value;
    
        let prefix = '';
        let suffix = '';
        
        switch(format) {
            case 'bold':
                prefix = '**';
                suffix = '**';
                break;
            case 'italic':
                prefix = '_';
                suffix = '_';
                break;
            case 'underline':
                prefix = '__';
                suffix = '__';
                break;
            case 'strikethrough':
                prefix = '~~';
                suffix = '~~';
                break;
            case 'code':
                prefix = '`';
                suffix = '`';
                break;
            case 'quote':
                prefix = '> ';
                break;
            case 'spoiler':
                prefix = '||';
                suffix = '||';
                break;
        }
        
        const newText = 
            text.substring(0, start) + 
            prefix + 
            text.substring(start, end) + 
            suffix + 
            text.substring(end);
        
        if (isReply) {
            setReplyText(newText);
        } else {
            textarea.value = newText;
            // Set cursor position after inserted format
            const newPosition = start + prefix.length + (end - start) + suffix.length;
            textarea.setSelectionRange(newPosition, newPosition);
            textarea.focus();
        }
    };
    
    return (
        <div className="max-w-2xl mx-auto p-6 sm:p-6 p-3 bg-white min-h-screen">
            <CommentHeader 
                commentCount={comments.length}
                sortBy={sortBy}
                setSortBy={setSortBy}
            />
            
            <CommentInput 
                onSubmit={handleSubmit}
                insertFormat={insertFormat}
            />
    
            <div className="space-y-6">
                <AnimatePresence>
                    {comments.map((comment) => (
                        <Comment
                            key={comment.id}
                            comment={comment}
                            replyingTo={replyingTo}
                            setReplyingTo={setReplyingTo}
                            onReplySubmit={handleSubmit}
                            insertFormat={insertFormat}
                        />
                    ))}
                </AnimatePresence>
            </div>
        </div>
    );
}