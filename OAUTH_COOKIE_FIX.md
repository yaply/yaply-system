# OAuth Cookie Fix - Implementation Summary

## Problem
Cookies were not being set during the OAuth flow because:
1. The API was setting cookies on `api.yaply.chat` during a redirect response
2. Browsers don't reliably persist cookies set during redirects, especially with `sameSite: 'none'`
3. The immediate redirect prevented cookies from being properly stored

## Solution Implemented

### Backend Changes

1. **Modified OAuth Provider Callbacks** (`oauth_google.ts`, `oauth_discord.ts`, `oauth_facebook.ts`)
   - Instead of setting cookies directly in the response before redirect, we now pass tokens in the URL
   - The tokens are URL-encoded and passed as a query parameter
   - Example: `/auth/success?message=login-success&tokens={encoded_json}`

2. **Modified OAuth Finish Endpoint** (`finish.ts`)
   - Returns tokens in the JSON response instead of setting cookies
   - Frontend will handle cookie setting through a dedicated endpoint

3. **Created New Cookie-Setting Endpoint** (`set-cookies.ts`)
   - New endpoint: `POST /api/auth/set-cookies`
   - Accepts `refresh_token` and `access_token` in request body
   - Sets them as httpOnly cookies with proper security settings
   - This endpoint is called from the frontend AFTER the OAuth flow completes

### Frontend Changes

1. **Updated Success Page** (`auth/success/page.tsx`)
   - Extracts tokens from URL parameters
   - Makes a POST request to `/api/auth/set-cookies` with the tokens
   - Sets cookies via the backend (maintaining httpOnly security)
   - Shows loading/success/error states
   - Closes the window after cookies are set

2. **Updated OAuth Register Page** (`auth/oauth-register/page.tsx`)
   - After successful registration, extracts tokens from response
   - Calls `/api/auth/set-cookies` to set them as httpOnly cookies
   - Closes the window after completion

## How It Works Now

### Flow 1: Login with Existing Account
1. User clicks OAuth button on `yaply.chat` or `embed.yaply.chat`
2. Redirected to `api.yaply.chat/api/auth/oauth/{provider}`
3. Redirected to OAuth provider (Google/Discord/Facebook)
4. User authorizes
5. Redirected back to `api.yaply.chat/api/auth/oauth/{provider}/callback`
6. Backend generates tokens and redirects to `yaply.chat/auth/success?tokens={encoded_tokens}`
7. Frontend extracts tokens and POSTs to `api.yaply.chat/api/auth/set-cookies`
8. Backend sets httpOnly cookies
9. Window closes

### Flow 2: New User Registration
1. Steps 1-5 same as above
6. Backend redirects to `yaply.chat/auth/oauth-register?token={temp_token}`
7. User sets password and submits
8. POST to `/api/auth/oauth/finish` returns tokens in response
9. Frontend POSTs tokens to `/api/auth/set-cookies`
10. Backend sets httpOnly cookies
11. Window closes

## Key Improvements

✅ **Reliable Cookie Setting**: Cookies are set via a dedicated endpoint, not during redirects
✅ **Maintains Security**: Cookies remain httpOnly (not accessible via JavaScript)
✅ **Cross-Domain Support**: Works with `sameSite: 'none'` and `domain: '.yaply.chat'`
✅ **Works in Popups**: Properly handles both popup and full-page OAuth flows
✅ **Better Error Handling**: Frontend shows loading/error states

## Important Notes

### For Production

1. **HTTPS is REQUIRED** for `sameSite: 'none'` cookies to work
   - Make sure `secure: true` is enabled in production
   - Current code: `secure: process.env.NODE_ENV === 'production'`

2. **Environment Variables**
   - Ensure `NODE_ENV=production` is set in production
   - Verify `BACKEND_URL` is correctly set in frontend env

3. **Domain Configuration**
   - All cookies are set with `domain: '.yaply.chat'`
   - This works for: `yaply.chat`, `embed.yaply.chat`, `api.yaply.chat`
   - Make sure all subdomains use HTTPS

### Security Considerations

1. **Token in URL**: Tokens are briefly exposed in URL during redirect
   - Tokens are encoded and only present momentarily
   - Immediately consumed and removed from browser history
   - Alternative: Use session storage or postMessage for even more security

2. **CORS Configuration**: Already properly configured
   - Origin: `yaply.chat` and `embed.yaply.chat`
   - Credentials: enabled

### Testing Checklist

- [ ] Test login on `yaply.chat`
- [ ] Test login on `embed.yaply.chat` (popup)
- [ ] Test new user registration flow
- [ ] Verify cookies appear in browser DevTools
- [ ] Verify cookies work across subdomains
- [ ] Test all three providers (Google, Discord, Facebook)
- [ ] Test in incognito/private mode
- [ ] Verify `secure` flag is set in production

## Troubleshooting

If cookies still don't work:

1. **Check Browser Console**: Look for CORS errors or failed requests
2. **Check Network Tab**: Verify `Set-Cookie` headers are present in `/set-cookies` response
3. **Check Cookie Settings**: 
   - Should be `httpOnly: true`
   - Should be `secure: true` in production
   - Should be `sameSite: none`
   - Should have `domain: .yaply.chat`
4. **Verify HTTPS**: `sameSite: none` requires HTTPS
5. **Check Browser Settings**: Some browsers block third-party cookies by default
6. **Clear Browser Cache**: Old cookies might be interfering

## Alternative Approach (If Still Issues)

If this approach doesn't work, consider:

1. **Use Session Storage + PostMessage**: 
   - Store tokens in sessionStorage in popup
   - Use `window.opener.postMessage()` to send to parent
   - Parent window calls `/set-cookies`

2. **Server-Side Session**:
   - Instead of JWT tokens in cookies
   - Use server-side sessions with session ID in cookie
   - More complex but more reliable

3. **Subdomain Approach**:
   - Move auth flow to same domain (no redirects to api subdomain)
   - Use Next.js API routes on `yaply.chat` as proxy to backend
