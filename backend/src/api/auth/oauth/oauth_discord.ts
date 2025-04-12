import express from 'express';
import axios from 'axios';
import qs from 'querystring';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();
const router = express.Router();

const {
  DISCORD_CLIENT_ID,
  DISCORD_CLIENT_SECRET,
  DISCORD_REDIRECT_URI,
  JWT_SECRET,
  FRONTEND_URL
} = process.env;

// OAuth Provider -> Discord
router.get('/', (req, res) => {
  const discordUrl = 'https://discord.com/api/oauth2/authorize?' + qs.stringify({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: DISCORD_REDIRECT_URI,
    response_type: 'code',
    scope: 'identify email',
    prompt: 'consent'
  });

  return res.redirect(discordUrl);
});

// OAuth Provider -> Discord Callback
router.get('/callback', async (req, res) => {
  const { code } = req.query;

  if (!code || typeof code !== 'string') {
    return res.redirect(`${FRONTEND_URL}/auth/error?message=missing-code`);
  }

  try {
    // Exchange code for token
    const tokenRes = await axios.post(
      'https://discord.com/api/oauth2/token',
      qs.stringify({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        code,
        redirect_uri: DISCORD_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    const accessToken = tokenRes.data.access_token;

    // Get user info
    const userRes = await axios.get('https://discord.com/api/users/@me', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const { id, email, username, avatar } = userRes.data;

    if (!email) {
      return res.redirect(`${FRONTEND_URL}/auth/error?message=email-not-available`);
    }

    // Same as Google: temp token to /auth/finish
    const tempToken = jwt.sign(
      {
        provider: 'discord',
        external_id: id,
        email,
        name: username,
        picture: avatar
          ? `https://cdn.discordapp.com/avatars/${id}/${avatar}.png`
          : null,
      },
      JWT_SECRET as string,
      { expiresIn: '15m' }
    );

    return res.redirect(`${FRONTEND_URL}/auth/oauth-register?token=${tempToken}`);
  } catch (err) {
    console.error('[DISCORD OAUTH ERROR]', err);
    return res.redirect(`${FRONTEND_URL}/auth/error?message=oauth-failed`);
  }
});

export default router;
