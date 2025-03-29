import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const router = Router();

router.post('/', async (req: Request, res: Response) => {
    const { comment_section_id, parent_comment_id, commenter_id, attachment, comment_content } = req.body as {
        comment_section_id: string;
        parent_comment_id?: number;
        commenter_id?: string;
        attachment?: string;
        comment_content?: string;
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

    // Determine nested level
    let nested_level = 0;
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

    // Create the comment
    const comment = await prisma.comment.create({
        data: {
            content: comment_content || null,
            comment_section_id: comment_section_id,
            parent_comment_id: parent_comment_id || null,
            commenter_id: commenter_id || null,
            attachment: attachment || null,
            nested_level: nested_level,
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