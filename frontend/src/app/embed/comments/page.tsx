'use client';
import { useState, useEffect } from 'react';
import { Comment as CommentType } from './types';
import { CommentHeader } from './components/CommentHeader';
import { CommentInput } from './components/CommentInput';
import CommentList from './components/CommentList';


export default function CommentsEmbed() {
    const [isLoading, setIsLoading] = useState(true);

    const [replyingTo, setReplyingTo] = useState<number | null>(null);
    const [replyText, setReplyText] = useState('');
    const [isReplyTextareaFocused, setIsReplyTextareaFocused] = useState(false);
    const [sortBy, setSortBy] = useState('newest');
    const [activeDropdown, setActiveDropdown] = useState<number | null>(null);
    const [comments, setComments] = useState<CommentType[]>([]);
    const [commentsCounter, setCommentsCounter] = useState(0);

    useEffect(() => {
        setIsLoading(true);
    
        // Placeholder comments
        setComments([
            {
                id: 1,
                author: "John Doe",
                content: "This is a great article! Thanks for sharing.",
                timestamp: "2 hours ago",
                upvotes: 0,
                downvotes: 0,
                replies: []
            },
            {
                id: 2,
                author: "Jane Smith",
                content: "I have a different perspective on this...",
                timestamp: "1 hour ago",
                upvotes: 0,
                downvotes: 0,
                replies: [
                    {
                        id: 3,
                        author: "Bob Johnson",
                        content: "I agree with Jane, actually.",
                        timestamp: "45 minutes ago",
                        upvotes: 0,
                        downvotes: 0,
                        replies: [],
                        parent_comment_id: 2,
                        level: 1
                    }
                ]
            }
        ]);

        // Set isLoading to false after setting comments
        setIsLoading(false);
    }, []);  // Empty dependency array ensures this runs once

    // Count le comments
    // TODO: THIS IS TEMPORARY!
    // Because we aren't going to fetch all comments at once, this will NOT work properly.
    // Instead, return the comment count from the backend.
    useEffect(() => {
        let count = comments.length;

        // Loop through comments and count replies
        comments.forEach((comment) => {
            console.log(comment.replies.length);
            count += comment.replies.length;
            console.log(count);
        });

        setCommentsCounter(count);
    }, [comments]); // Run this whenever comments change 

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
                                upvotes: 0,
                                downvotes: 0,
                                replies: [],
                                parent_comment_id: c.id,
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
                upvotes: 0,
                downvotes: 0,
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

    // This function will handle building a proper map out of the comments
    // in order to display parent-children relationships properly
    function buildCommentTree(comments: CommentType[]): CommentType[] {
        const map = new Map<number, CommentType>();
    
        // Initialize map with comment IDs
        comments.forEach(comment => {
            // Initialize each comment with an empty replies array
            map.set(comment.id, { ...comment, replies: [] });
        });
    
        const result: CommentType[] = [];
    
        comments.forEach(comment => {
            if (comment.parent_comment_id !== undefined) {
                const parent = map.get(comment.parent_comment_id);
                if (parent) {
                    parent.replies.push(map.get(comment.id) as CommentType);
                }
            } else {
                result.push(map.get(comment.id) as CommentType);
            }
        });
    
        return result;
    }
    
    return (
        <div className="max-w-2xl mx-auto p-6 sm:p-6 p-3 bg-white min-h-screen">
            <CommentHeader 
                commentCount={commentsCounter}
                sortBy={sortBy}
                setSortBy={setSortBy}
            />
            
            <CommentInput 
                onSubmit={handleSubmit}
                insertFormat={insertFormat}
            />
    
            {/* Conditional Rendering */}
            {isLoading ? (
                <div className="flex justify-center items-center h-full">
                    {/* TODO: replace this with an actual loading animation 🤔 */}
                    <span>Loading comments...</span>
                </div>
            ) : (
                <CommentList
                    comments={comments}
                    replyingTo={replyingTo}
                    setReplyingTo={setReplyingTo}
                    handleSubmit={handleSubmit}
                    insertFormat={insertFormat}
                    setIsLoading={setIsLoading}
                />
            )}
        </div>
    );
}