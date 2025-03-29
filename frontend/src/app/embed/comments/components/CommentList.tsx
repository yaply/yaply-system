import { useState, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Comment as CommentType } from '../types';
import { Comment } from '../components/Comment';


interface CommentListProps {
    comments: CommentType[];
    replyingTo: number | null;
    setReplyingTo: (value: number | null) => void;
    handleSubmit: (comment: string) => void;
    insertFormat: (text: string) => void;
    setIsLoading: (value: boolean) => void;
}

function CommentList({ comments, replyingTo, setReplyingTo, handleSubmit, insertFormat, setIsLoading }: CommentListProps) {
    const [timestamps, setTimestamps] = useState<{ [key: string]: string }>({});

    // Helper function to format timestamp based on time difference
    function formatTimestamp(unixTimestamp: number) {
        console.log("Format Timestamp was ran.");
        const now: Date = new Date(); // Ensure 'now' is a Date object
        const commentDate: Date = new Date(unixTimestamp * 1000); // Convert Unix timestamp to Date
    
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

    return (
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
                        timestamp={timestamps[comment.id] || formatTimestamp(Number(comment.commented_time))}
                    />
                ))}
            </AnimatePresence>
        </div>
    );
}

export default CommentList;
