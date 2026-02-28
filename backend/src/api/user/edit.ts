import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import multer from 'multer';
import authMiddleware from '../../middleware/authMiddleware';
import { uploadToR2 } from '../helper';

const storage = multer.memoryStorage();
const upload = multer({ storage });

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 15,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, upload.single('attachment'), async (req: Request, res: Response) => {
    const { password, currentPassword, displayName, bio, enableNameEffect, nameColor, glowEnabled, glowColor, glowAnimation, avatarBorder } = req.body;
    const attachment = req.file;

    const enableNameEffectNormalized = enableNameEffect === 'true' || enableNameEffect === true;
    const glowEnabledNormalized = glowEnabled === 'true' || glowEnabled === true;

    // Verify display name
    const displayNameRegex = /^[a-zA-Z0-9_ ]{3,20}$/; // Alphanumeric, spaces and underscores, 3-20 characters
    if (displayName && !displayNameRegex.test(displayName)) {
        res.status(400).json({ message: 'Invalid display name format.', status: 'error' });
        return;
    }

    // Verify enableNameEffect, nameColor, glowEnabled, glowColor, glowAnimation
    // All of these could be null or undefined, and that is fine.
    // But if they arent, then verify that:
    // enableNameEffect is a boolean
    // nameColor is in format #FFFFFF
    // glowEnabled is a boolean
    // glowColor is in format #FFFFFF
    // glowAnimation is one of "none", "pulse", "bounce" 

    // Verify enableNameEffect, nameColor, glowEnabled, glowColor, glowAnimation
    const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;
    const validGlowAnimations = ["none", "pulse", "bounce"];

    // Convert enableNameEffect to boolean if provided
    if (enableNameEffect !== undefined && enableNameEffect !== null) {
        const normalizedValue = enableNameEffect.toString().toLowerCase();

        if (normalizedValue === "true") {
            req.body.enableNameEffect = true;
        } else if (normalizedValue === "false") {
            req.body.enableNameEffect = false;
        } else {
            res.status(400).json({
                message: 'enableNameEffect must be either "true" or "false".',
                status: 'error'
            });
            return;
        }
    }

    // nameColor must be hex if provided
    if (nameColor !== undefined && nameColor !== null && !hexColorRegex.test(nameColor)) {
        res.status(400).json({ message: 'nameColor must be in format #FFFFFF.', status: 'error' });
        return;
    }

    // Convert glowEnabled to boolean if provided
    if (glowEnabled !== undefined && glowEnabled !== null) {
        const normalizedValue = glowEnabled.toString().toLowerCase();

        if (normalizedValue === "true") {
            req.body.glowEnabled = true;
        } else if (normalizedValue === "false") {
            req.body.glowEnabled = false;
        } else {
            res.status(400).json({
                message: 'glowEnabled must be either "true" or "false".',
                status: 'error'
            });
            return;
        }
    }

    // glowColor must be hex if provided
    if (glowColor !== undefined && glowColor !== null && !hexColorRegex.test(glowColor)) {
        res.status(400).json({ message: 'glowColor must be in format #FFFFFF.', status: 'error' });
        return;
    }

    // glowAnimation must be valid string if provided
    if (glowAnimation !== undefined && !validGlowAnimations.includes(glowAnimation)) {
        res.status(400).json({ message: 'glowAnimation must be one of "none", "pulse", or "bounce".', status: 'error' });
        return;
    }

    // Validate avatarBorder if provided
    const validAvatarBorders = ["none", "flame", "ice", "rainbow", "gold", "neon-green", "purple-haze"];
    if (avatarBorder !== undefined && avatarBorder !== null && !validAvatarBorders.includes(avatarBorder)) {
        res.status(400).json({ message: 'Invalid avatar border selection.', status: 'error' });
        return;
    }

    // Verify current password (if provided)
    if (currentPassword) {
        const user = await prisma.users.findUnique({
            where: { user_id: req.user?.userId },
            select: { user_password: true }
        });

        const hashed_password = await bcrypt.hash(password, 12);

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
            uploaded_attachment = await uploadToR2(attachment.buffer, attachment.mimetype);
        } catch (err) {
            console.error('[UPLOAD_ERROR]', err);
            res.status(500).json({ message: 'Failed to upload attachment.', status: 'error' });
            return;
        }
    }

    // before updating user profile
    const oldAvatar = req.user?.userPfp;

    if (oldAvatar && uploaded_attachment) {
        await prisma.attachmentsToBeDeleted.create({
            data: {
                file_url: oldAvatar,
                user_id: req.user?.userId,
                type: "profile_picture",
                delete_after: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            }
        });
    }

    // CHECK IF USER IS PREMIUM, before allowing cosmetic changes
    // the field to check is:   has_colored_name_effect  Boolean @default(false)
    if ((nameColor || glowColor || glowEnabled || glowAnimation) && !enableNameEffect) {
        const user = await prisma.users.findUnique({
            where: { user_id: req.user?.userId },
            select: { has_colored_name_effect: true }
        });

        if (!user?.has_colored_name_effect) {
            res.status(403).json({ message: 'You must be a premium user to use name colors or glow effects.', status: 'error' });
            return;
        }
    }

    try {
        const updateData: any = {};

        if (password) {
            // Hash the password
            const hashedPassword = await bcrypt.hash(password, 12);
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

        if (enableNameEffect !== undefined && enableNameEffect !== null) {
            updateData.enable_name_effect = enableNameEffectNormalized;
        }

        if (nameColor !== undefined && nameColor !== null) {
            updateData.name_color = nameColor;
        }

        if (glowEnabled !== undefined && glowEnabled !== null) {
            updateData.glow_enabled = glowEnabledNormalized;
        }

        if (glowColor !== undefined && glowColor !== null) {
            updateData.glow_color = glowColor;
        }

        if (glowAnimation !== undefined && glowAnimation !== null) {
            updateData.glow_animation = glowAnimation;
        }

        if (avatarBorder !== undefined && avatarBorder !== null) {
            updateData.avatar_border = avatarBorder === 'none' ? null : avatarBorder;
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