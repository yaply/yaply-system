export interface Comment {
    id: number;
    commenter: {
        user_id: string | null,
        user_name: string | null,
        user_display_name: string | null,
        user_bio: string | null,
        user_pfp: string | null,
        bans?: {
            reason: string,
            unban_at: string,
            issued_by: {
                user_id: string,
                user_name: string,
                user_display_name: string
            }
        }[],
    }
    comment_section_id: string;
    content: string | null;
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
        user_id: string | null,
        user_display_name: string | null
        user_name: string | null;
    }
    commenter_id?: string | null;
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
    is_deleted: boolean;
}

export interface UserData {
    userId: string;
    userName: string;
    userDisplayName: string | null;
    userPfp: string | null;
    userBio: string | null;
    isModerator?: boolean;
    isBanned?: boolean;
    banInfo?: {
        reason: string,
        banned_at: string,
        unban_at: string,
        issued_by: {
            user_id: string,
            user_name: string,
            user_display_name: string,
            user_pfp: string,
        }
    }
    warnings?: {
        id: string;
        issued_by: {
            user_display_name: string | null;
        } | null;
        is_automatic: boolean;
        reason: string;
        created_at: string | Date;
    }[]
}