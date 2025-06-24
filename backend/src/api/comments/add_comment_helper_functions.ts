import { PrismaClient } from '@prisma/client';
import { promises as fs } from 'fs';
import path from 'path';
import stringSimilarity from "string-similarity";

type Rule = {
    words: string; // comma-separated, may include regex
    action: string; // e.g. "delete", "flag"
};

type MatchResult = {
    word: string;
    action: string;
};

const ACTION_PRIORITY: Record<string, number> = {
    "flag": 0,
    "delete": 1,
    "ban-1d": 2,
    "ban-7d": 3,
    "ban-14d": 4,
    "ban-28d": 5,
    "ban-permanent": 6,
};

type Result = {
    word: string;
    action: string;
};


const getWorstAction = (results: Result[]): string => {
    return results.reduce((worst, current) => {
        return ACTION_PRIORITY[current.action] > ACTION_PRIORITY[worst] ? current.action : worst;
    }, results[0].action);
};



// helper function to scan comment content for bad words from OUR own list
export const check_for_bad_words = async (content: string) => {
    const filePath = path.join(__dirname, 'lists', 'bad_words_en.txt');
    const fileContent = await fs.readFile(filePath, 'utf-8');

    const badWords = fileContent
        .split('\n')
        .map(w => w.trim().toLowerCase())
        .filter(Boolean); // remove empty lines

    const matches: { bad_word: string; start_position: number; end_position: number }[] = [];

    const lowerContent = content.toLowerCase();

    for (const word of badWords) {
        let index = 0;

        while ((index = lowerContent.indexOf(word, index)) !== -1) {
            matches.push({
                bad_word: word,
                start_position: index,
                end_position: index + word.length
            });

            index += word.length; // move past the current match
        }
    }

    return matches;
}


export const check_for_possible_spam = async (
    user_id: string,
    comment_content: string,
    prisma: PrismaClient
): Promise<boolean> => {
    const now = new Date();
    const tenSecondsAgo = new Date(now.getTime() - 10 * 1000);

    // 1. Fetch last 5 comments by user within last 30 seconds for more context
    const recentComments = await prisma.comment.findMany({
        where: {
            commenter_id: user_id,
            commented_time: {
                gte: tenSecondsAgo,
            },
        },
        orderBy: {
            commented_time: "desc",
        },
        take: 5,
    });

    // 2. Check if more than 3 comments were made in last 10 seconds
    if (recentComments.length >= 3) {
        return true;
    }

    // 3. Check similarity with the last 3 comments
    const similarComments = recentComments.filter(comment => {
        if (!comment.content) return false;
        const similarity = stringSimilarity.compareTwoStrings(comment_content, comment.content);
        return similarity >= 0.85; // high similarity threshold
    });

    if (similarComments.length >= 3) {
        return true;
    }

    return false;
};


export const check_content_against_rules = (
    content: string,
    rules: Rule[]
): MatchResult[] => {
    const results: MatchResult[] = [];

    for (const rule of rules) {
        const words = rule.words.split(",").map(w => w.trim()).filter(Boolean);

        for (const word of words) {
            let isRegex = false;
            let pattern: RegExp;

            // Check if word is a regex pattern (starts and ends with `/`)
            if (word.startsWith("/") && word.endsWith("/")) {
                try {
                    const raw = word.slice(1, -1);
                    pattern = new RegExp(raw, "gi"); // global, case-insensitive
                    isRegex = true;
                } catch (e) {
                    console.warn(`Invalid regex pattern: ${word}`, e);
                    continue;
                }
            } else {
                const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                pattern = new RegExp(`\\b${escaped}\\b`, "gi");
            }

            const matches = [...content.matchAll(pattern)];
            for (const match of matches) {
                results.push({
                    word: match[0], // the actual matched word/phrase
                    action: rule.action,
                });
            }
        }
    }

    return results;
};


export const handle_auto_action = async ({
    prisma,
    comment,
    commentSection,
    website,
    results,
}: {
    prisma: PrismaClient;
    comment: any;
    commentSection: any;
    website: any;
    results: Result[];
}): Promise<{
    found_issue_: boolean;
    avoid_notifications_because_of_autoflag_: boolean;
}> => {
    let found_issue_ = false;
    let avoid_notifications_because_of_autoflag_ = false;

    const worstAction = getWorstAction(results);

    const userId = comment.commenter_id;

    if (!userId) {
        console.warn("Comment has no user attached — skipping auto action.");
        return { found_issue_, avoid_notifications_because_of_autoflag_ };
    }

    switch (worstAction) {
        case "flag":
            await prisma.autoFlag.create({
                data: {
                    comment_id: comment.id,
                    comment_section_id: commentSection.id,
                    user_id: userId,
                    auto_flag_reason: "Words detected against your custom list",
                    bad_words: results,
                    details: "No details available",
                    resolved_at: null,
                    resolved: false,
                    delete_at: null,
                    resolved_action_taken: null,
                },
            });

            found_issue_ = true;
            avoid_notifications_because_of_autoflag_ = true;
            break;

        case "delete":
            await prisma.comment.update({
                where: { id: comment.id },
                data: {
                    is_deleted: true,
                    content: "[deleted]",
                },
            });

            found_issue_ = true;
            break;

        default:
            // This is a ban
            const banDurations: Record<string, number> = {
                "ban-1d": 1,
                "ban-7d": 7,
                "ban-14d": 14,
                "ban-28d": 28,
                "ban-permanent": 365 * 10, // 10 years = effectively permanent
            };

            const banDays = banDurations[worstAction];
            const now = new Date();
            const unban_at =
                worstAction === "ban-permanent"
                    ? null
                    : new Date(now.getTime() + banDays * 24 * 60 * 60 * 1000);

            // 1. Create WebsiteBan
            await prisma.websiteBan.create({
                data: {
                    user_id: userId,
                    website_id: website.id,
                    reason: "Auto-ban due to comment content",
                    banned_at: now,
                    unban_at: unban_at,
                    issued_by_id: null,
                },
            });

            // 2. Create ModerationHistory
            await prisma.moderationHistory.create({
                data: {
                    user_id: userId,
                    website_id: website.id,
                    type: worstAction === "ban-permanent" ? "ban" : "mute",
                    issued_by_id: null,
                    is_automatic: true,
                    reason: "Auto-ban due to comment content",
                    created_at: now,
                },
            });

            // 3. Delete the comment
            await prisma.comment.update({
                where: { id: comment.id },
                data: {
                    is_deleted: true,
                    content: "[deleted]",
                },
            });

            found_issue_ = true;
            break;
    }

    return {
        found_issue_,
        avoid_notifications_because_of_autoflag_,
    };
};