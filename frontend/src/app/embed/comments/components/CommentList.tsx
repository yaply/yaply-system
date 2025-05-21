import { useState, useEffect, useCallback } from 'react'; 
import { AnimatePresence, motion } from 'framer-motion';
import type { Comment as CommentType, UserData } from '../types';
import { Comment as CommentComponent } from '../components/Comment';
import { CommentFooter } from './CommentFooter';
import { ImageModal } from './ImageModal';

interface CommentListProps {
    comments: CommentType[];
    replyingTo: number | null;
    setReplyingTo: (value: number | null) => void;
    handleSubmit: (comment: string, parentId?: number | null) => void;
    insertFormat: (text: string) => void;
    setIsLoading: (value: boolean) => void;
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
}

function CommentList({ 
    comments, 
    replyingTo, 
    setReplyingTo, 
    handleSubmit, 
    insertFormat, 
    setIsLoading,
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
    isCommentSectionLocked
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
        console.log(`[CommentList] handleNavigateComment called with index: ${index}`);
        setActiveCommentIndex(index);
        const commentElement = document.getElementById(`comment-${index}`);
        if (commentElement) {
            commentElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            // Add a visual highlight
            commentElement.classList.add('comment-active');
            setTimeout(() => commentElement.classList.remove('comment-active'), 1000);
        }
    }, []);

    const handleVote = (commentId: number, voteType: 'up' | 'down' | null) => {
        setVotes(prev => ({
            ...prev,
            [commentId]: voteType
        }));
    };

    
    // Helper function to format timestamp based on time difference
    function formatTimestamp(unixTimestamp: number) {
        console.log("Format Timestamp was ran.");
        const now: Date = new Date(); // Ensure 'now' is a Date object
        const commentDate: Date = new Date(unixTimestamp * 1000); // Convert Unix timestamp to Date
        console.log(commentDate);
        const diffInSeconds: number = Math.floor((now.getTime() - commentDate.getTime()) / 1000); // Use getTime() to ensure numeric operations
    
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
    }

    useEffect(() => {
        // A recursive function to traverse through all comments and nested replies
        const updateTimestamps = (commentsList: any[]): { [key: string]: string } => {
            const updatedTimestamps: { [key: string]: string } = {};
    
            commentsList.forEach(comment => {
                const timestamp = formatTimestamp(Number(comment.commented_time));
                updatedTimestamps[comment.id] = timestamp;
                comment.timestamp = timestamp;
    
                if (comment.replies && comment.replies.length > 0) {
                    comment.replies.forEach((reply: any) => {
                        const reply_timestamp = formatTimestamp(Number(reply.commented_time));
                        updatedTimestamps[reply.id] = reply_timestamp;
                        reply.timestamp = reply_timestamp;

                        // Recurse for nested replies
                        if (reply.replies && reply.replies.length > 0) {
                            const nestedRepliesTimestamps = updateTimestamps(reply.replies); // Recursive call for nested replies
                            Object.assign(updatedTimestamps, nestedRepliesTimestamps);
                        }
                    });
                }
            });

            console.log("Updated Timestamps: ", updatedTimestamps);

            return updatedTimestamps;
        };

        // Update the timestamps immediately after the first render
        const initialTimestamps = updateTimestamps(comments);
        setTimestamps(initialTimestamps); // Set initial timestamps

        // Set the interval to update timestamps every minute
        const interval = setInterval(() => {
            const updatedTimestamps = updateTimestamps(comments);
            setTimestamps(updatedTimestamps);
        }, 60000); // Update every minute (60,000 ms)

        // Clean up the interval on component unmount
        return () => clearInterval(interval);

    }, [comments]); // Dependency on comments to trigger updates


    const itemVariants = {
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
    };

    console.log(`[CommentList] Rendering. activeCommentIndex: ${activeCommentIndex}, comments.length: ${comments.length}`);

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
                    {comments.length > 0 ? (
                        comments.map((comment, idx) => (
                            <motion.div
                                key={`comment-motion-${comment.id}`}
                                custom={idx}
                                variants={itemVariants}
                                exit="exit"
                                className={isSortTransitioning ? "comment-sort-transition" : ""}
                            >
                                <CommentComponent
                                    key={comment.id}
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
                                />
                            </motion.div>
                        ))
                    ) : (
                        <p className="text-text-secondary text-center">No comments yet, start the conversation now!</p>
                    )}
                </AnimatePresence>

                <div id="loadingMoreComments">
                    <p className="text-text-secondary text-center">Fetching more comments...</p>
                </div>
            </motion.div>

            <ImageModal imageUrl={modalImage} onClose={closeImageModal} />

            <style jsx global>{`
                .comment-sort-transition {
                    transition: all 0.25s ease; 
                    /* Use foreground-hover variable with opacity */
                    background-color: var(--color-foreground-hover); 
                    opacity: 0.7; /* Adjust opacity if needed, or remove if base color is distinct enough */
                    border-radius: 0.375rem;
                }
                
                @keyframes highlight-fade {
                    /* Use primary-highlight variable (which now holds hex) */
                    0% { background-color: var(--color-primary-highlight); } 
                    100% { background-color: transparent; }
                }
                
                .comment-active {
                    animation: highlight-fade 0.6s ease-out; 
                }
            `}</style>
            
            <CommentFooter />
        </div>
    );
}

export default CommentList;