export interface Comment {
    id: number;
    commenter: {
        user_id: string,
        user_name: string,
        user_display_name: string,
        user_pfp: string
    }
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
    replying_to?: {
        user_id: string,
        user_display_name: string
    }
    commenter_id?: string;
    relevance: number;
    upvoters?: {
        user_id: string;
    }[];
    downvoters?: {
        user_id: string;
    }[];
    upvoted?: boolean;
    downvoted?: boolean;
    isHighlighted?: boolean;
    attachment?: string | null;
    attachment_is_spoiler?: boolean;
    error?: string;
    is_edited: boolean;
}

export interface UserData {
    userId: string;
    userName: string;
    userDisplayName: string | null;
    userPfp: string | null;
}