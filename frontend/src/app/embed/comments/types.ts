export interface Comment {
    id: number;
    author: string;
    content: string;
    timestamp: string;
    upvotes: number;
    downvotes: number;
    replies: Comment[];
    parent_comment_id: number | null;
    commented_time: string;
    level: number;
    reply_count: number;
    mentions?: string[];
    replying_to?: string;
    commenter_id?: string;
    relevance: number;
}

export interface UserData {
    userId: string,
    userName: string,
    userDisplayName: string | null,
    userPfp: string | null;
}