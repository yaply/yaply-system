import express from 'express';
import authMiddleware from '../../../middleware/authMiddleware';

const router = express.Router();

router.post('/', authMiddleware, async (req, res) => {
    const adminkey = req.cookies?.admin_key;
    const ADMIN_KEY = process.env.ADMIN_KEY;

    if (adminkey === ADMIN_KEY) {
        // Set cookie for 2 weeks (in milliseconds)
        const isProduction = process.env.NODE_ENV === 'production';

        res.cookie('admin_key', ADMIN_KEY, {
            maxAge: 14 * 24 * 60 * 60 * 1000, // 2 weeks
            httpOnly: false,
            sameSite: isProduction ? 'none' : 'lax',
            secure: isProduction,
            domain: isProduction ? '.yaply.chat' : undefined
        });
        res.status(200).json({ success: true });
    } else {
        res.status(401).json({ success: false, message: 'Not authorized' });
    }
});

export default router;
