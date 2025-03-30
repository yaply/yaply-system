import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();
const router = Router();

// User registration endpoint
router.post('/register', async (req, res) => {
    try {
        // Extract user data from request body
        const {
            user_name,
            user_email,
            user_password,
            user_display_name,
            user_bio,
            user_pfp
        } = req.body;

        // Validate required fields
        if (!user_name || !user_email || !user_password) {
            res.status(400).json({ error: 'Username, email, and password are required', status: 'error' });
            return;
        }

        // Check if user already exists
        const existingUser = await prisma.users.findFirst({
            where: {
                OR: [
                    { user_name },
                    { user_email }
                ]
            }
        });

        if (existingUser) {
            res.status(409).json({ error: 'Username or email already exists', status: 'error' });
            return;
        }

        // Hash the password
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(user_password, saltRounds);

        // Create new user
        const newUser = await prisma.users.create({
            data: {
                user_id: crypto.randomUUID(), // Generate a UUID for user_id
                user_name,
                user_email,
                user_password: hashedPassword,
                user_display_name: user_display_name || user_name,
                user_bio,
                user_pfp
            }
        });

        // Remove password from response
        const { user_password: _, ...userWithoutPassword } = newUser;

        res.status(201).json({
            message: 'User registered successfully',
            user: userWithoutPassword
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to register user', status: 'error' });
    }
});

export default router;