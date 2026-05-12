import { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';
import multer from 'multer';
import { uploadToR2, uploadToR2__link } from '../helper';
import { check_for_bad_words, check_for_possible_spam, check_content_against_rules, handle_auto_action } from './add_comment_helper_functions';
import axios from 'axios';

const storage = multer.memoryStorage();
const upload = multer({ storage });

const prisma = new PrismaClient();
const router = Router();

type Rule = {
    words: string;
    action: string;
};

const isValidRule = (obj: any): obj is Rule => {
    return (
        obj &&
        typeof obj === "object" &&
        typeof obj.words === "string" &&
        typeof obj.action === "string"
    );
};

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, upload.single('attachment'), async (req: Request, res: Response) => {
    console.log("This is user", req.user);

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to post comments.', status: 'error' });
        return
    }

    const { comment_section_id, parent_comment_id, commenter_id, comment_content, replying_to, attachment_is_spoiler, attachment_tenor } = req.body as {
        comment_section_id: string;
        parent_comment_id?: number;
        commenter_id: string;
        comment_content?: string;
        replying_to?: string;
        attachment_is_spoiler?: string;
        attachment_tenor?: string;
    };

    const TURNSTILE_ENABLED = false; // Set to true to re-enable Cloudflare Turnstile verification on comment posting. It is currently disabled because it is causing some issues with certain users being unable to post comments, even though they are not bots. This needs to be investigated further.

    if (TURNSTILE_ENABLED) {
        const token = req.body.turnstile_token;

        if (!token) {
            res.status(400).json({
                message: "Something went wrong while our anti-bot verification was running a scan on you. Please disable all extensions and try again.",
                status: "error",
            });
            return;
        }

        const { data } = await axios.post(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            new URLSearchParams({
                secret: process.env.TURNSTILE_SECRET_KEY!,
                response: token,
            })
        );

        if (!data.success) {
            console.log("Turnstile failed:", data["error-codes"]);
            res.status(400).json({
                message: "Something went wrong while our anti-bot verification was running a scan on you. Please disable all extensions and try again.",
                status: "error",
            });
            return;
        }
    } else {
        console.warn("[comments] Turnstile verification is temporarily disabled.");
    }
    // check if user has reached their maximum amount of comments before having to verify their email address
    const userEmailVerification = await prisma.users.findUnique({
        where: { user_id: req.user.userId },
        select: {
            has_verified: true,
            left_comments_before_verification: true,
        },
    });

    if (!userEmailVerification) {
        res.status(400).json({ message: "User not found.", status: "error" });
        return;
    }

    // user not verified & limit reached
    if (!userEmailVerification.has_verified && userEmailVerification.left_comments_before_verification <= 0) {
        res.status(403).json({
            message:
                "You must verify your email before you can post more comments. Check your inbox or request a new verification email in Settings.",
            status: "email_not_verified",
        });
        return;
    }

    // if unverified + still has comments left → decrement by 1
    if (!userEmailVerification.has_verified) {
        await prisma.users.update({
            where: { user_id: req.user.userId },
            data: {
                left_comments_before_verification: {
                    decrement: 1,
                },
            },
        });
    }

    console.log("This is attachment_is_spoiler: " + attachment_is_spoiler);

    const attachment = req.file as Express.Multer.File | undefined;

    if (!comment_section_id) {
        res.status(400).json({ message: 'Comment section ID is required', status: 'error' });
        return;
    }

    const commentSection = await prisma.commentSection.findUnique({
        where: { id: comment_section_id },
        include: {
            website: {
                select: {
                    minimum_account_age_in_days: true,
                    minimum_member_age_for_attachments_in_days: true,
                    minimum_member_age_for_upvoting_in_days: true,
                    allow_attachments: true,
                    enable_auto_flag: true,
                    bad_word_filter: true,
                    spam_protection: true,
                    auto_action_rules: true,
                    moderators: {
                        select: {
                            user_id: true,
                        },
                    },
                },
            },
        },
    });

    // Decode comment section ID to extract website_id
    const decodedCommentSectionId = decodeURIComponent(comment_section_id);
    const website_id = decodedCommentSectionId.split('$$$<<<>>>')[0];
    if (!website_id) {
        res.status(400).json({ message: 'Invalid comment section ID format', status: 'error' });
        return;
    }

    if (!commentSection || !commentSection.website) {
        res.status(404).json({ message: 'Comment section not found', status: 'error' });
        return;
    }

    const website = commentSection.website;

    const isModerator = website.moderators.some(m => m.user_id === req.user?.userId);

    if (!isModerator) {
        // Minimum account age restriction
        if (website.minimum_account_age_in_days > 0) {
            const user = await prisma.users.findUnique({
                where: { user_id: req.user.userId },
                select: { registered_at: true },
            });

            if (user?.registered_at) {
                const now = Math.floor(Date.now() / 1000);
                const registeredAt = typeof user.registered_at === "bigint"
                    ? Number(user.registered_at)
                    : parseInt(user.registered_at as any, 10);

                const accountAgeInDays = (now - registeredAt) / (60 * 60 * 24);

                if (accountAgeInDays < website.minimum_account_age_in_days) {
                    res.status(403).json({
                        message: `Your account must be at least ${website.minimum_account_age_in_days} days old to comment on this website.`,
                        status: 'error',
                    });
                    return;
                }
            }
        }

        //Attachment restrictions
        if (attachment || attachment_tenor) {
            // Check if attachments are allowed
            if (!website.allow_attachments) {
                res.status(403).json({
                    message: 'Attachments are not allowed on this website.',
                    status: 'error',
                });
                return;
            }

            // Check minimum member age for attachments
            if (website.minimum_member_age_for_attachments_in_days > 0) {
                const user = await prisma.users.findUnique({
                    where: { user_id: req.user.userId },
                    select: { member_for: true },
                });

                const memberFor = (user?.member_for as Record<string, number>) || {};
                const joinedAt = memberFor[website_id];

                if (!joinedAt) {
                    res.status(403).json({
                        message: 'You must be a member of this website to post attachments.',
                        status: 'error',
                    });
                    return;
                }

                const now = Math.floor(Date.now() / 1000);
                const membershipAgeInDays = (now - joinedAt) / (60 * 60 * 24);

                if (membershipAgeInDays < website.minimum_member_age_for_attachments_in_days) {
                    res.status(403).json({
                        message: `You must be a member for at least ${website.minimum_member_age_for_attachments_in_days} days to post attachments.`,
                        status: 'error',
                    });
                    return;
                }
            }
        }
    }


    if (!commentSection) {
        res.status(404).json({ message: 'Comment section not found', status: 'error' });
        return;
    }

    // If comment section is currently locked
    if (comment_section_id) {
        const website_id = decodeURIComponent(comment_section_id).split('$$$<<<>>>...')[0];

        // Check if the user is a moderator of the current website using website_id
        const isModerator = await prisma.website.findFirst({
            where: {
                id: website_id,
                moderators: {
                    some: {
                        user_id: req.user?.userId
                    }
                }
            }
        });

        if (req.user) req.user.isModerator = isModerator ? true : false;
    }

    console.log("User is currently moderator:", req.user.isModerator);
    if (commentSection.is_locked && !req.user.isModerator) {
        res.status(400).json({ message: 'Comment section is currently locked and you may not add new comments.', status: 'error' })
        return;
    }

    if (!commenter_id) {
        res.status(404).json({ message: 'User ID is required', status: 'error' });
        return;
    }

    if (commenter_id !== req.user.userId) {
        res.status(400).json({ message: 'You are not authorized to comment on behalf of another user.', status: 'error' })
        return;
    }

    // Check if the user is banned from the website
    const userBan = await prisma.websiteBan.findFirst({
        where: {
            user_id: req.user.userId,
            website_id: website_id,
            OR: [
                { unban_at: null }, // User is permanently banned
                { unban_at: { gt: new Date() } }, // User is temporarily banned and the ban is still active
            ],
        },
    });

    if (userBan) {
        res.status(403).json({
            message: 'You are banned from commenting on this website. Refresh for more information.',
            status: 'error',
        });
        return;
    }

    // Validata attachment_is_spoiler
    let isSpoiler = false;
    try {
        isSpoiler = attachment_is_spoiler === "true";
    } catch {
        res.status(400).json({ message: 'Attachment_is_spoiler field must be a string that represents a bool.', status: 'error' });
        return;
    }

    console.log("This is attachment_is_spoiler: " + attachment_is_spoiler);

    // Validate attachment (if provided)
    if (attachment) {
        // Check if the file is of type 'Express.Multer.File'
        if (!attachment || !attachment.mimetype || !attachment.size) {
            res.status(400).json({ message: 'Invalid file', status: 'error' });
            return;
        }

        // Check file type (make sure it's an image)
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']; // Adjust according to your needs
        if (!allowedTypes.includes(attachment.mimetype)) {
            res.status(400).json({ message: 'Only image files are allowed (JPEG, PNG, GIF, WebP)', status: 'error' });
            return;
        }

        // Check file size
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (attachment.size > maxSize) {
            res.status(400).json({ message: 'File size exceeds the maximum limit of 5MB', status: 'error' });
            return;
        }
    }
    if (attachment_tenor) {
        // verify its a tenor gif
        const tenorRegex = /^https:\/\/(media\.)?tenor\.com\/.+\.(gif|webp)([?&].*)?$/i;
        const yaplyRegex = /^https:\/\/cdn\.yaply\.chat\/.+$/;
        if (!tenorRegex.test(attachment_tenor) && !yaplyRegex.test(attachment_tenor)) {
            res.status(400).json({ message: 'Invalid GIF URL', status: 'error' });
            return;
        }
    }

    // Ensure that either content or attachment is provided
    if (!comment_content && !attachment && !attachment_tenor) {
        res.status(400).json({ message: 'Comment content or attachment is required', status: 'error' });
        return;
    }

    // max comment content length is 1000 chars
    if (comment_content && comment_content.length > 1000) {
        res.status(400).json({ message: 'Max comment length is 1000 characters', status: 'error' });
        return;
    }

    // Determine nested level
    let nested_level = 0;
    let nested_level_2_comment_id: string | undefined = "";
    if (parent_comment_id) {
        let parent = await prisma.comment.findUnique({
            where: { id: Number(parent_comment_id) },
            include: { parentComment: true },  // Include the parentComment relation
        });

        // Calculate the nested level by following the parent-child chain
        while (parent) {
            nested_level++;
            if (parent.parentComment) {
                parent = await prisma.comment.findUnique({
                    where: { id: parent.parentComment.id },
                    include: { parentComment: true },  // Include the parentComment relation in the next iteration
                });
            } else {
                parent = null;
            }
        }
    }

    // TODO: Rewrite this function. It is an absolute mess. 
    // What it does is, if a comment is a nested level >= 3, then it finds the comment of nested level 2 it belongs to
    // and saves its ID in the nested_level_2_comment_id field of the comment being created.
    // This is done to make it easier to fetch the comments later on, as we can just query for the nested_level_2_comment_id field
    // Also it updates the reply_count of the nested level 2 comment.
    if (nested_level > 2) {
        let __nested_level_2_comment;
        let __temp_nested_level = nested_level;
        let __parent_comment_id = parent_comment_id; // Start with the original parent_comment_id

        while (__temp_nested_level >= 2) {
            __nested_level_2_comment = await prisma.comment.findUnique({
                where: { id: Number(__parent_comment_id) },
                include: { parentComment: true },  // Include the parentComment relation
            });
            if (__nested_level_2_comment && __nested_level_2_comment.parentComment) {
                nested_level_2_comment_id = __nested_level_2_comment.parentComment.id.toString();
                __parent_comment_id = __nested_level_2_comment.parentComment.id;
            }

            if (__nested_level_2_comment?.nested_level == 2) {
                nested_level_2_comment_id = __nested_level_2_comment?.id.toString(); // Store the ID of the comment at level 2
                __nested_level_2_comment.reply_count = __nested_level_2_comment.reply_count + 1; // Increment the reply count
                await prisma.comment.update({
                    where: { id: Number(__nested_level_2_comment.id) },
                    data: { reply_count: __nested_level_2_comment.reply_count },
                });
                break;
            }
            __temp_nested_level--;
        }
    }

    let uploaded_attachment: string | null = null;
    if (attachment) {
        uploaded_attachment = await uploadToR2(attachment.buffer, attachment.mimetype);
    } else if (attachment_tenor) {
        uploaded_attachment = await uploadToR2__link(attachment_tenor);
    }

    // Create the comment
    const comment = await prisma.comment.create({
        data: {
            content: comment_content || null,
            comment_section_id,
            parent_comment_id: Number(parent_comment_id) || null,
            attachment: uploaded_attachment,
            attachment_is_spoiler: isSpoiler,
            nested_level,
            nested_level_2_comment_id: nested_level_2_comment_id?.toString() ?? "",

            commenter_id: commenter_id || null,
            replying_to_id: replying_to || null,
        },
    });

    // Add child relation if it's a reply
    if (parent_comment_id) {
        await prisma.comment.update({
            where: { id: Number(parent_comment_id) },
            data: {
                childComments: {
                    connect: { id: comment.id },
                },
            },
        });
    }

    // Increment the comments_count in the CommentSection
    await prisma.commentSection.update({
        where: { id: comment_section_id },
        data: {
            comments_count: {
                increment: 1, // Increment the comments_count by 1
            },
        },
    });//

    let avoid_notifications_because_of_autoflag: boolean = false;
    let found_issue: boolean = false;
    if (commentSection && commentSection.website.enable_auto_flag) {
        if (commentSection.website.bad_word_filter) {
            // do bad word filtering
            const results = await check_for_bad_words(comment_content || "");

            if (results.length > 0) {
                // we have bad words, create an autoflag

                await prisma.autoFlag.create({
                    data: {
                        comment_id: comment.id,
                        comment_section_id: commentSection.id,
                        user_id: req.user.userId,
                        auto_flag_reason: "Bad word(s) detected",
                        bad_words: results,
                        details: "No details available",
                        resolved_at: null,
                        resolved: false,
                        delete_at: null,
                        resolved_action_taken: null
                    }
                });
                avoid_notifications_because_of_autoflag = true;
                found_issue = true;
            }
        }

        if (commentSection.website.spam_protection && found_issue === false) {
            const check_spam = await check_for_possible_spam(req.user.userId, comment.content || "", prisma);

            if (check_spam) {
                found_issue = true;
                avoid_notifications_because_of_autoflag = true;

                await prisma.autoFlag.create({
                    data: {
                        comment_id: comment.id,
                        comment_section_id: commentSection.id,
                        user_id: req.user.userId,
                        auto_flag_reason: "Spam detected",
                        details: "No details available",
                        resolved_at: null,
                        resolved: false,
                        delete_at: null,
                        resolved_action_taken: null
                    }
                });
            }
        }

        const rawRules = commentSection.website.auto_action_rules;

        if (Array.isArray(rawRules) && found_issue === false) {
            const validRules: Rule[] = rawRules.filter(isValidRule);

            if (validRules.length > 0) {
                const results = check_content_against_rules(comment.content || "", validRules);

                if (results.length > 0) {
                    const { found_issue_, avoid_notifications_because_of_autoflag_ } = await handle_auto_action({
                        prisma,
                        comment,
                        commentSection,
                        website: commentSection.website,
                        results,
                    });

                    avoid_notifications_because_of_autoflag = avoid_notifications_because_of_autoflag_;
                    found_issue = found_issue_;
                }
            }
        }
    }


    // Handle notifications sending
    // for user whos being replied to
    // ONLY SEND OUT NOTIFICATIONS IF COMMENT IS NOT CURRENTLY PENDING AUTOFLAG
    if (avoid_notifications_because_of_autoflag === false) {
        if (replying_to) {
            // Check if the replying_to user exists
            const replyingToUser = await prisma.users.findUnique({
                where: { user_id: replying_to },
            });

            if (replyingToUser && replyingToUser.user_id !== req.user.userId) {
                // Create a notification for the user being replied to
                await prisma.notification.create({
                    data: {
                        user_id: replying_to,
                        source_user_id: req.user.userId,
                        type: 'replied',
                        read: false,
                        comment_id: comment.id,
                    },
                });
            }
        }
        // for any mentions in the comment
        if (comment_content) {
            const mentionRegex = /@(\w+)/g; // Matches @username
            let match;
            while ((match = mentionRegex.exec(comment_content)) !== null) {
                const mentionedUsername = match[1];
                // Find the user by username
                const mentionedUser = await prisma.users.findUnique({
                    where: { user_name: mentionedUsername },
                });

                if (mentionedUser && mentionedUser.user_id !== req.user.userId) { // Don't notify self
                    // Create a notification for the mentioned user
                    await prisma.notification.create({
                        data: {
                            user_id: mentionedUser.user_id,
                            source_user_id: req.user.userId,
                            type: 'mentioned',
                            read: false,
                            comment_id: comment.id,
                        },
                    });

                    // Check if user has more than 250 notifications, and remove oldest if so
                    const notifCount = await prisma.notification.count({
                        where: { user_id: mentionedUser.user_id },
                    });
                    if (notifCount > 250) {
                        // Find the oldest notifications exceeding the 250 most recent
                        const excessNotifs = await prisma.notification.findMany({
                            where: { user_id: mentionedUser.user_id },
                            orderBy: { created_at: 'asc' },
                            skip: 250,
                            select: { id: true },
                        });
                        if (excessNotifs.length > 0) {
                            await prisma.notification.deleteMany({
                                where: {
                                    id: { in: excessNotifs.map(n => n.id) },
                                },
                            });
                        }
                    }
                }
            }
        }
    }

    // Update website analystics
    await prisma.websiteActivityEvent.create({
        data: {
            website_id: website_id,
            user_id: req.user.userId,
            action: "posted_comment"
        }
    })

    res.json({
        message: 'Comment added successfully',
        status: 'success',
        data: comment,
    });
});

export default router;
