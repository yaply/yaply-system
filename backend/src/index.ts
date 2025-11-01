import express, { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import bodyParser from "body-parser";
import Stripe from "stripe";
import { } from '../types/express/types';
import dotenv from 'dotenv';
import handleUnbans from "./cron/handleUnbans";
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
dotenv.config();

// Importing routers
import commentsRouter from './api/comments';
import commentSectionRouter from './api/comment_section';
import websiteRouter from './api/website';
import userRouter from './api/user';
import reactionsRouter from './api/reactions';
import authRouter from './api/auth';
//import handleDeleteModLogs from './cron/handleDeleteModLogs';
import handleDeleteUnusedCdn from './cron/handleDeleteUnusedCdn';
import handleExpiredVerification from './cron/handleExpiredVerification';
import adminRouter from './api/admin';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const app = express();
const PORT = process.env.PORT || 4000;

import cors from 'cors';

app.use(cors({
    origin: true,
    credentials: true,
}));

app.use((req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin;
    console.log("Origin:", origin);

    if (origin) {
        res.header('Access-Control-Allow-Origin', origin);
        res.header('Access-Control-Allow-Credentials', 'true');
        res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
        res.header(
            'Access-Control-Allow-Headers',
            'Content-Type, Authorization, X-Requested-With, X-Referer, X-Forwarded-For, X-Auth-Source'
        );
    }

    if (req.method === 'OPTIONS') {
        res.sendStatus(204); // preflight response
        return;
    }

    next();
});

console.log('Frontend URL:', process.env.FRONTEND_URL);

app.get('/test-cors', (req, res) => {
    res.json({ message: 'CORS test successful' });
});

app.get("/api/set_test_cookie", (req: Request, res: Response) => {
    // Set a cookie that expires after 1 day
    res.cookie("yaply_first_party", "1", {
        httpOnly: false,       // visible to JS (set to true if you want it hidden)
        secure: true,          // must be true for HTTPS
        sameSite: "none",      // needed for cross-site cookies
        domain: ".yaply.chat", // share across subdomains
        path: "/",
        maxAge: 24 * 60 * 60 * 1000, // 1 day in milliseconds
    });

    res.status(200).json({ message: "✅ Test cookie set successfully (expires in 1 day)" });
});


const allowedOrigins = [process.env.FRONTEND_URL, process.env.LANDING_PAGE_URL, "http://localhost:3001"];


app.use(cookieParser());

// STRIPE STUFF

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: "2025-08-27.basil",
});

/**
 * Webhook endpoint — must use raw body for signature verification.
 * Use express.raw only on this route to avoid body parsing modifying the raw payload.
 */
app.post(
    "/webhook",
    bodyParser.raw({ type: "application/json" }),
    async (req: Request, res: Response) => {
        const sig = req.headers["stripe-signature"] as string;
        const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

        let event: Stripe.Event;

        try {
            // Verify the raw request body
            event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
        } catch (err: any) {
            console.error("❌ Webhook signature verification failed:", err.message);
            res.status(400).send(`Webhook Error: ${err.message}`);
            return;
        }

        // ✅ Handle successful checkout
        if (event.type === "checkout.session.completed") {
            const session = event.data.object as Stripe.Checkout.Session;

            try {
                const userId = session.metadata?.userId;
                if (!userId) {
                    console.error("⚠️ Missing userId in session metadata");
                } else {
                    await prisma.users.update({
                        where: { user_id: userId },
                        data: { has_colored_name_effect: true },
                    });
                    console.log(`✅ Granted cosmetic to user ${userId}`);
                }
            } catch (err) {
                console.error("❌ Failed to grant cosmetic:", err);
            }
        }

        res.json({ received: true });
    }
);


// Middleware to parse JSON bodies
app.use(express.json());

// Adding routers to the API
app.use('/api/comments', commentsRouter);
app.use('/api/comment_section', commentSectionRouter);
app.use('/api/website', websiteRouter);
app.use('/api/user', userRouter);
app.use('/api/reactions', reactionsRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);


app.get('/', (req: Request, res: Response) => {
    res.json({ message: 'Yaply API is running! 🚀', status: 'success' });
});

// STRIPE STUFF

app.post("/create-checkout-session", async (req: Request, res: Response) => {
    const { priceId, quantity = 1, userId, currency = "usd", unitAmount } = req.body;

    try {
        const line_item = priceId
            ? { price: priceId, quantity }
            : {
                price_data: {
                    currency,
                    product_data: { name: "Colored Name + Glow Effect" },
                    unit_amount: unitAmount ?? 149, // cents
                },
                quantity,
            };

        const session = await stripe.checkout.sessions.create({
            payment_method_types: ["card"],
            line_items: [line_item],
            mode: "payment",
            success_url: `${process.env.LANDING_PAGE_URL}/checkout-success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.LANDING_PAGE_URL}/checkout-cancel`,
            metadata: { userId: userId ?? "" }, // helpful for webhook fulfillment
            // optionally set customer_email: req.body.email
        });

        // Return the Stripe Checkout URL to the frontend
        res.json({ url: session.url });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: (err as Error).message });
    }
});

/**
 * Retrieve session (used by frontend success page to verify quickly).
 * IMPORTANT: still rely on webhook for final fulfillment.
 */
app.get("/verify-session", async (req: Request, res: Response) => {
    const sessionId = req.query.session_id as string;
    if (!sessionId) {
        res.status(400).json({ error: "Missing session_id" });
        return;
    }

    try {
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        res.json({ session });
    } catch (err) {
        res.status(500).json({ error: (err as Error).message });
    }
});


// Run cron job
handleUnbans();
handleDeleteUnusedCdn();
handleExpiredVerification();

// --- HTTP Server for Express + WebSocket ---
const server = http.createServer(app);

// --- WebSocket Server ---
const wss = new WebSocketServer({ server });
const rooms = new Map<string, Set<WebSocket>>();

wss.on("connection", (ws, req) => {
    console.log("🔗 [WS] New client connected from", req.socket.remoteAddress);

    let roomId: string | null = null;

    ws.on("message", (msg) => {
        try {
            const rawMessage = msg.toString();
            console.log("📩 [WS] Raw message received:", rawMessage);

            const data = JSON.parse(rawMessage);
            console.log("🧩 [WS] Parsed message:", data);

            if (data.type === "join") {
                roomId = data.roomid;
                if (!roomId) {
                    console.warn("⚠️ [WS] Join message missing roomid");
                    return;
                }

                if (!rooms.has(roomId)) {
                    rooms.set(roomId, new Set());
                    console.log(`🆕 [ROOM] Created new room '${roomId}'`);
                }

                rooms.get(roomId)!.add(ws);
                console.log(`✅ [ROOM] Client joined room '${roomId}'. Total clients: ${rooms.get(roomId)!.size}`);
            }

            if (data.type === "relay") {
                console.log(`📤 [RELAY] Message to relay in room '${roomId}'`);
                if (!roomId) {
                    console.warn("⚠️ [RELAY] No roomId set for this client; cannot relay");
                    return;
                }

                const roomClients = rooms.get(roomId);
                if (!roomClients || roomClients.size === 0) {
                    console.warn(`⚠️ [RELAY] Room '${roomId}' has no connected clients`);
                    return;
                }

                console.log(`📡 [RELAY] Broadcasting to ${roomClients.size - 1} other clients in '${roomId}'`);

                let sentCount = 0;

                roomClients.forEach((client) => {
                    if (client !== ws && client.readyState === WebSocket.OPEN) {
                        client.send(
                            JSON.stringify({ type: "relay", ciphertext: data.ciphertext })
                        );
                        sentCount++;
                        console.log("➡️ [RELAY] Sent message to a client in room", roomId);
                    }
                });

                if (sentCount === 0) {
                    console.log(`ℹ️ [RELAY] No other open clients in room '${roomId}' to receive message`);
                } else {
                    console.log(`✅ [RELAY] Relayed message to ${sentCount} clients in '${roomId}'`);
                }
            }
        } catch (err) {
            console.error("❌ [WS] Invalid message or error during handling:", err);
        }
    });

    ws.on("close", () => {
        console.log("❎ [WS] Client disconnected");

        if (roomId && rooms.has(roomId)) {
            rooms.get(roomId)!.delete(ws);
            console.log(`👋 [ROOM] Client left room '${roomId}'. Remaining: ${rooms.get(roomId)!.size}`);

            if (rooms.get(roomId)!.size === 0) {
                rooms.delete(roomId);
                console.log(`🗑️ [ROOM] Room '${roomId}' deleted (empty)`);
            }
        }
    });

    ws.on("error", (err) => {
        console.error("🚨 [WS] Error:", err);
    });
});


server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    if (process.env.NODE_ENV === "production") {
        console.log(`Use wss:// protocol for WebSocket connections behind your proxy`);
    } else {
        console.log(`Use ws:// protocol for WebSocket connections locally`);
    }
});