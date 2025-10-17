import React, { useState, useEffect, useCallback, useMemo } from 'react'; 
import { AnimatePresence, motion } from 'framer-motion';
import type { Comment as CommentType, UserData, GifResult } from '../types';
import { Comment as CommentComponent } from '../components/Comment';
import { CommentFooter } from './CommentFooter';
import { ImageModal } from './ImageModal';

interface CommentListProps {
    comments: CommentType[];
    replyingTo: number | null;
    setReplyingTo: (value: number | null) => void;
    handleSubmit: (comment: string, parentId?: number | null) => void;
    insertFormat: (text: string) => void;
    isSortTransitioning?: boolean; // Add this prop for sort transition state
    sortKey?: string; // Add this prop to identify the current sort method
    commentSectionId: string;
    userData: UserData | null;
    setHasAttachmentMainComment: (value: boolean) => void;
    hasAttachmentMainComment: boolean;
    errorWhenSubmitting?: string | null;
    editingId: number | null;
    setEditingId: (value: number | null) => void;
    setComments: (value: CommentType[]) => void;
    setErrorWhenSubmitting: (value: string | null) => void;
    whichErrorComment: number | null;
    setWhichErrorComment: (value: number | null) => void;
    setPinnedComment: (value: CommentType | null) => void;
    mods: string[];
    mentionableUsers: string[];
    setMentionableUsers: (value: string[]) => void;
    setCommentsFromThread: (value: CommentType[]) => void;
    isCommentSectionLocked: boolean;
    // GIF-related props
    gifResults: GifResult[];
    handleFetchGifs: (query: string) => Promise<void>;
}

function CommentList({ 
    comments, 
    replyingTo, 
    setReplyingTo, 
    handleSubmit, 
    insertFormat,
    isSortTransitioning = false,
    sortKey = 'default',
    commentSectionId,
    userData,
    setHasAttachmentMainComment,
    hasAttachmentMainComment,
    errorWhenSubmitting,
    editingId,
    setEditingId,
    setComments,
    setErrorWhenSubmitting,
    whichErrorComment,
    setWhichErrorComment,
    setPinnedComment,
    mods,
    mentionableUsers,
    setMentionableUsers,
    setCommentsFromThread,
    isCommentSectionLocked,
    gifResults,
    handleFetchGifs
}: CommentListProps) {
    const [timestamps, setTimestamps] = useState<{ [key: string]: string }>({});
    const [votes, setVotes] = useState<Record<number, 'up' | 'down' | null>>({});
    const [activeCommentIndex, setActiveCommentIndex] = useState(0);
    const [modalImage, setModalImage] = useState<string | null>(null);

        // Function to open the modal (Add these functions)
    const openImageModal = (imageUrl: string) => {
        setModalImage(imageUrl);
    };
    
        // Function to close the modal (Add these functions)
    const closeImageModal = () => {
        setModalImage(null);
    };

    const handleNavigateComment = useCallback((index: number) => {
        setActiveCommentIndex(index);
        const commentElement = document.getElementById(`comment-${index}`);
        if (commentElement) {
            commentElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            // Add a visual highlight
            commentElement.classList.add('comment-active');
            setTimeout(() => commentElement.classList.remove('comment-active'), 1000);
        }
    }, []);

    const handleVote = useCallback((commentId: number, voteType: 'up' | 'down' | null) => {
        setVotes(prev => ({
            ...prev,
            [commentId]: voteType
        }));
    }, []);

    
    // Memoize timestamp formatting to avoid recalculation on every render
    const formatTimestamp = useCallback((unixTimestamp: number) => {
        const now: Date = new Date();
        const commentDate: Date = new Date(unixTimestamp * 1000);
        const diffInSeconds: number = Math.floor((now.getTime() - commentDate.getTime()) / 1000);
    
        if (diffInSeconds < 60) {
            return "Just now";
        } else if (diffInSeconds < 3600) {
            const minutes = Math.floor(diffInSeconds / 60);
            return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
        } else if (diffInSeconds < 86400) {
            const hours = Math.floor(diffInSeconds / 3600);
            return `${hours} hour${hours > 1 ? 's' : ''} ago`;
        } else if (diffInSeconds < 604800) {
            const days = Math.floor(diffInSeconds / 86400);
            return `${days} day${days > 1 ? 's' : ''} ago`;
        } else if (diffInSeconds < 2592000) {
            const weeks = Math.floor(diffInSeconds / 604800);
            return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
        } else {
            const months = Math.floor(diffInSeconds / 2592000);
            return `${months} month${months > 1 ? 's' : ''} ago`;
        }
    }, []);

    // Memoize timestamp updates to avoid unnecessary recalculations
    const updateTimestamps = useCallback((commentsList: CommentType[]): { [key: string]: string } => {
        const updatedTimestamps: { [key: string]: string } = {};

        const processComment = (comment: CommentType) => {
            const timestamp = formatTimestamp(Number(comment.commented_time));
            updatedTimestamps[comment.id] = timestamp;
            comment.timestamp = timestamp;

            if (comment.replies && comment.replies.length > 0) {
                comment.replies.forEach(processComment);
            }
        };

        commentsList.forEach(processComment);
        return updatedTimestamps;
    }, [formatTimestamp]);

    // Only update timestamps on initial load and every minute, not on every comment change
    useEffect(() => {
        const initialTimestamps = updateTimestamps(comments);
        setTimestamps(initialTimestamps);

        const interval = setInterval(() => {
            setTimestamps(prev => {
                // Only update if component is still mounted and has comments
                if (comments.length > 0) {
                    return updateTimestamps(comments);
                }
                return prev;
            });
        }, 60000);

        return () => clearInterval(interval);
    }, [comments, updateTimestamps]);

    const itemVariants = useMemo(() => ({
        hidden: { opacity: 0, y: -20 },
        visible: (i: number) => ({ 
            opacity: 1, 
            y: 0, 
            transition: { 
                delay: i * 0.03,
                duration: 0.25,
                type: "spring",
                stiffness: 300,
                damping: 24 
            } 
        }),
        exit: { opacity: 0, y: 20, transition: { duration: 0.15 } }
    }), []);

    return (
        <div>
            <motion.div
                className="space-y-2"
                initial="hidden"
                animate="visible"
                variants={{
                    hidden: { opacity: 0 },
                    visible: { 
                        opacity: 1,
                        transition: { 
                            staggerChildren: 0.03,
                            delayChildren: 0.1,
                            when: "beforeChildren"
                        } 
                    }
                }}
                key={sortKey}
            >
                <AnimatePresence mode="popLayout">
                    <div>
                        {comments.length > 0 ? (
                        comments.map((comment, idx) => (
                            <motion.div key={`comment-motion-${comment.id}`} custom={idx} variants={itemVariants} exit="exit">
                                <CommentComponent
                                    key={comment.id || `temp-comment`}
                                    id={`comment-${idx}`}
                                    comment={comment}
                                    replyingTo={replyingTo}
                                    setReplyingTo={setReplyingTo}
                                    onReplySubmit={handleSubmit}
                                    insertFormat={insertFormat}
                                    timestamp={timestamps[comment.id] || formatTimestamp(Number(comment.commented_time))}
                                    onVote={handleVote}
                                    currentVote={votes[comment.id]}
                                    votes={votes}
                                    index={idx}
                                    totalComments={comments.length}
                                    onNavigateComment={handleNavigateComment}
                                    isActive={idx === activeCommentIndex}
                                    commentSectionId={commentSectionId}
                                    sortKey={sortKey}
                                    userData={userData}
                                    setHasAttachmentMainComment={setHasAttachmentMainComment}
                                    hasAttachmentMainComment={hasAttachmentMainComment}
                                    openImageModal={openImageModal}
                                    errorWhenSubmitting={errorWhenSubmitting}
                                    editingId={editingId}
                                    setEditingId={setEditingId}
                                    comments={comments}
                                    setComments={setComments}
                                    setErrorWhenSubmitting={setErrorWhenSubmitting}
                                    whichCommentError={whichErrorComment}
                                    setWhichCommentError={setWhichErrorComment}
                                    setPinnedComment={setPinnedComment}
                                    mods={mods}
                                    mentionableUsers={mentionableUsers}
                                    setMentionableUsers={setMentionableUsers}
                                    setCommentsFromThread={setCommentsFromThread}
                                    isCommentSectionLocked={isCommentSectionLocked}
                                    gifResults={gifResults}
                                    handleFetchGifs={handleFetchGifs}
                                />
                            </motion.div>
                        ))
                        ) : (
                        <motion.p
                            className="text-text-secondary text-center"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                        >
                            No comments yet, start the conversation now!
                        </motion.p>
                        )}
                    </div>
                </AnimatePresence>

                <div id="loadingMoreComments">
                    <p className="text-text-secondary text-center">Fetching more comments...</p>
                </div>
            </motion.div>

            <ImageModal imageUrl={modalImage} onClose={closeImageModal} />

            
            <CommentFooter />
        </div>
    );
}

export default React.memo(CommentList);