import { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';
import multer from 'multer';
import { uploadToR2, uploadToR2__link } from '../helper';

// Set up multer storage (storing files in memory here)
const storage = multer.memoryStorage();
const upload = multer({ storage });

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

const normalizeCdnUrl = (url?: string | null) => {
    if (!url) return null;
    if (!url.startsWith("https://cdn.yaply.chat")) return url;
    return url.split(/[?&]/)[0];
};

router.post('/', authMiddleware, authLimiter, upload.single('attachment'), async (req: Request, res: Response) => {
    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to edit comments.', status: 'error' });
        return
    }

    const { comment_section_id, commenter_id, comment_content, attachment_is_spoiler, attachment_tenor, comment_id } = req.body as {
        comment_section_id: string;
        commenter_id: string;
        comment_content?: string;
        attachment_is_spoiler?: string;
        attachment_tenor?: string;
        comment_id?: number;
    };

    console.log("This is attachment_is_spoiler: " + attachment_is_spoiler);

    const attachment = req.file as Express.Multer.File | undefined; // Type assertion for file

    // this temporary makes sure the commenter is the author of the post
    // in the future, mods might also be able to edit comments, so this will need to be changed
    if (req.user.userId !== commenter_id) {
        res.status(400).json({ message: 'You may only edit your own messages.', status: 'error' });
        return;
    }

    // Validate the input
    if (!comment_section_id) {
        res.status(400).json({ message: 'Comment section ID is required', status: 'error' });
        return;
    }

    // Check if the comment section exists
    const commentSection = await prisma.commentSection.findUnique({
        where: { id: comment_section_id },
    });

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

    // Validata user
    if (!commenter_id) {
        res.status(404).json({ message: 'User ID is required', status: 'error' });
        return;
    }

    // Extract website_id from comment_section_id
    const decodedCommentSectionId = decodeURIComponent(comment_section_id);
    const website_id = decodedCommentSectionId.split('$$$<<<>>>')[0];

    // Check if the user is banned from the website
    const userBan = await prisma.websiteBan.findFirst({
        where: {
            user_id: commenter_id,
            website_id: website_id,
            OR: [
                { unban_at: null }, // User is permanently banned
                { unban_at: { gt: new Date() } }, // User is temporarily banned and the ban is still active
            ],
        },
    });

    if (userBan) {
        res.status(403).json({
            message: 'You are banned from commenting on this website. You may not edit comments at the moment. Refresh for more information.',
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
        // verify it's either a Tenor GIF or an i.ibb.co GIF
        const tenorRegex = /^https:\/\/(media\.)?tenor\.com\/.+\.(gif|webp)([?&].*)?$/i;
        const ibbRegex = /^https:\/\/i\.ibb\.co\/.+$/;
        const yaplyRegex = /^https:\/\/cdn\.yaply\.chat\/.+$/;

        console.log(attachment_tenor);
        if (!tenorRegex.test(attachment_tenor) && !ibbRegex.test(attachment_tenor) && !yaplyRegex.test(attachment_tenor)) {
            res.status(400).json({ message: 'Invalid GIF URL. Only Tenor or i.ibb.co GIFs are allowed.', status: 'error' });
            return;
        }
    }//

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

    // Ensure comment_id is provided
    console.log("This is comment_id: " + comment_id)
    if (!comment_id) {
        res.status(400).json({ message: 'Comment ID is required', status: 'error' });
        return;
    }

    const number_comment_id = Number(comment_id);
    console.log(number_comment_id);

    // Find the comment by ID
    const existingComment = await prisma.comment.findUnique({
        where: { id: number_comment_id },
    });

    if (!existingComment) {
        res.status(404).json({ message: 'Comment not found', status: 'error' });
        return;
    }

    if (existingComment.is_deleted) {
        res.status(400).json({ message: 'Comment is deleted and cannot be edited', status: 'error' });
        return;
    }

    const oldAttachmentRaw = existingComment.attachment || null;
    const oldAttachment = normalizeCdnUrl(oldAttachmentRaw);

    // normalize incoming URL (might be undefined/null when removing)
    const incomingUrlRaw = (attachment_tenor && typeof attachment_tenor === "string" && attachment_tenor.trim() !== "")
        ? attachment_tenor.trim()
        : null;

    const incomingUrl = normalizeCdnUrl(incomingUrlRaw);

    // start with assumption: keep whatever is already stored
    let newAttachment: string | null = oldAttachment;

    // CASE 1: user uploaded a new file (multipart)
    if (attachment) {
        newAttachment = await uploadToR2(attachment.buffer, attachment.mimetype);
    }
    // CASE 2: user provided a URL string (not removal)
    else if (incomingUrl) {
        const isSameAsOld = oldAttachment && incomingUrl === oldAttachment;

        if (isSameAsOld) {
            // same asset (possibly came in with &w=...), keep current stored value
            newAttachment = oldAttachment;
        } else if (incomingUrl.startsWith("https://cdn.yaply.chat")) {
            // already on our CDN but different id → treat as replace without re-upload
            newAttachment = incomingUrl;
        } else {
            // external link (tenor/i.ibb/etc.) → fetch and upload to our R2
            newAttachment = await uploadToR2__link(incomingUrl);
        }
    }
    // CASE 3: removal intent (no file and no URL field or empty)
    else {
        newAttachment = null;
    }

    // decide deletion scheduling (compare normalized values)
    const attachmentRemoved = !!oldAttachment && !newAttachment;
    const attachmentReplaced = !!oldAttachment && !!newAttachment && oldAttachment !== newAttachment;

    // only schedule delete if we actually changed/removed AND the old file is ours
    const oldIsOurs = !!oldAttachment && oldAttachment.startsWith("https://cdn.yaply.chat");
    if ((attachmentRemoved || attachmentReplaced) && oldIsOurs) {
        await prisma.attachmentsToBeDeleted.create({
            data: {
                file_url: oldAttachment,
                user_id: req.user!.userId,
                comment_id: number_comment_id,
                type: "comment_attachment",
                delete_after: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
            },
        });
    }


    // Update the comment
    const updatedComment = await prisma.comment.update({
        where: { id: number_comment_id },
        data: {
            content: comment_content || null,
            attachment: newAttachment,
            attachment_is_spoiler: isSpoiler !== undefined ? isSpoiler : false,
            is_edited: true,
        },
    });

    res.json({
        message: 'Comment updated successfully',
        status: 'success',
        data: updatedComment,
    });
});

export default router;
