import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { Prisma } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to post comments.', status: 'error' });
        return
    }

    const { comment_section_id, parent_comment_id, commenter_id, attachment, comment_content, replying_to } = req.body as {
        comment_section_id: string;
        parent_comment_id?: number;
        commenter_id: string;
        attachment?: string;
        comment_content?: string;
        replying_to?: string;
    };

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

    // Validata user
    if (!commenter_id) {
        res.status(404).json({ message: 'User ID is required', status: 'error' });
        return;
    }

    // Validate attachment (if it's provided, ensure it's just 1 file in a string format)
    if (attachment && typeof attachment !== 'string') {
        res.status(400).json({ message: 'Attachment must be a string representing a file', status: 'error' });
        return;
    }

    // Ensure that either content or attachment is provided
    if (!comment_content && !attachment) {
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
            where: { id: parent_comment_id },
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
                where: { id: __parent_comment_id },
                include: { parentComment: true },  // Include the parentComment relation
            });
            if (__nested_level_2_comment && __nested_level_2_comment.parentComment) {
                nested_level_2_comment_id = __nested_level_2_comment.parentComment.id.toString();
                __parent_comment_id = __nested_level_2_comment.parentComment.id;
            }

            if (__nested_level_2_comment?.nested_level == 2) {
                console.log("FOUND COMMENT: ", __nested_level_2_comment);
                console.log("Its nested level is: ", __nested_level_2_comment?.nested_level);
                nested_level_2_comment_id = __nested_level_2_comment?.id.toString(); // Store the ID of the comment at level 2
                __nested_level_2_comment.reply_count = __nested_level_2_comment.reply_count + 1; // Increment the reply count
                await prisma.comment.update({
                    where: { id: __nested_level_2_comment.id },
                    data: { reply_count: __nested_level_2_comment.reply_count },
                });
                break;
            }
            __temp_nested_level--;
        }
    }

    // Create the comment
    const comment = await prisma.comment.create({
        data: {
            content: comment_content || null,
            comment_section_id,
            parent_comment_id: parent_comment_id || null,
            attachment: attachment || null,
            nested_level,
            nested_level_2_comment_id: nested_level_2_comment_id?.toString() ?? "",

            commenter_id: commenter_id || null,
            replying_to_id: replying_to || null,
        },
    });

    // Add child relation if it's a reply
    if (parent_comment_id) {
        await prisma.comment.update({
            where: { id: parent_comment_id },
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
    });

    res.json({
        message: 'Comment added successfully',
        status: 'success',
        data: comment,
    });
});

export default router;
