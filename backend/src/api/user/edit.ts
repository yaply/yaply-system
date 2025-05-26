import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import multer from 'multer';
import authMiddleware from '../../middleware/authMiddleware';
import { uploadToImgBB } from '../helper';

const storage = multer.memoryStorage();
const upload = multer({ storage });

const prisma = new PrismaClient();
const router = Router();

router.post('/', authMiddleware, upload.single('attachment'), async (req: Request, res: Response) => {
    console.log(req.body);
    const { password, currentPassword, displayName, bio } = req.body;
    const attachment = req.file;

    // Verify display name
    const displayNameRegex = /^[a-zA-Z0-9_ ]{3,20}$/; // Alphanumeric, spaces and underscores, 3-20 characters
    if (displayName && !displayNameRegex.test(displayName)) {
        res.status(400).json({ message: 'Invalid display name format.', status: 'error' });
        return;
    }


    // Verify current password (if provided)
    console.log("Current password:", currentPassword);
    if (currentPassword) {
        const user = await prisma.users.findUnique({
            where: { user_id: req.user?.userId },
            select: { user_password: true }
        });

        console.log("User password:", user?.user_password);
        const hashed_password = await bcrypt.hash(password, 12);
        console.log("Hashed password:", hashed_password);
        console.log("Req.user.userId", req.user?.userId);

        if (user && user.user_password) {
            const isPasswordCorrect = await bcrypt.compare(hashed_password, user?.user_password);

            if (isPasswordCorrect) {
                res.status(400).json({ message: 'Current password is incorrect.', status: 'error' });
                return;
            }
        } else {
            res.status(400).json({ message: 'Current password is incorrect.', status: 'error' });
            return;
        }
    }

    // Verify password
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,100}$/; // At least 8 characters, at least one letter and one number, max 100
    if (password && !passwordRegex.test(password)) {
        res.status(400).json({ message: 'Password must be at least 8 characters long, less than 100, and contain at least one letter and one number.', status: 'error' });
        return;
    }

    // Verify bio
    if (bio) {
        const bioRegex = /^[^<>]{5,300}$/; // At least 5 characters, max 300, excluding < and >
        if (!bioRegex.test(bio)) {
            res.status(400).json({ message: 'Bio must be between 5 and 300 characters long and cannot contain < or >.', status: 'error' });
            return;
        }
    }

    // Verify attachment if present
    let uploaded_attachment = null;
    if (attachment) {
        const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/gif'];
        if (!allowedMimeTypes.includes(attachment.mimetype)) {
            res.status(400).json({ message: 'Attachment must be an image (JPEG, PNG, or GIF).', status: 'error' });
            return;
        }

        if (attachment.size > 5 * 1024 * 1024) { // 5 MB
            res.status(400).json({ message: 'Attachment must be under 5 megabytes.', status: 'error' });
            return;
        }

        try {
            // Convert Express.Multer.File to a File object
            const file = new File([attachment.buffer], attachment.originalname, {
                type: attachment.mimetype,
            });

            uploaded_attachment = await uploadToImgBB(file); // Pass the File object to your upload function
        } catch (err) {
            console.error('[UPLOAD_ERROR]', err);
            res.status(500).json({ message: 'Failed to upload attachment.', status: 'error' });
            return;
        }
    }

    try {
        const updateData: any = {};

        if (password) {
            // Hash the password
            const hashedPassword = await bcrypt.hash(password, 12);
            console.log("Hashed password:", hashedPassword);
            updateData.user_password = hashedPassword;
        }

        if (bio) {
            updateData.user_bio = bio;
        }

        if (uploaded_attachment) {
            updateData.user_pfp = uploaded_attachment;
        }

        if (displayName) {
            updateData.user_display_name = displayName;
        }

        // Update the user in the database
        await prisma.users.update({
            where: { user_id: req.user?.userId },
            data: updateData,
        });

        res.status(201).json({
            message: 'User edited successfully.',
            uploaded_attachment
        });
        return;
    } catch (err) {
        console.error('[EDIT_ERROR]', err);
        res.status(500).json({ message: 'Internal server error.' });
        return;
    }
});


export default router;