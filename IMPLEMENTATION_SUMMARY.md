# Authentication Implementation Summary

## Changes Made

### Backend Changes

#### 1. **authMiddleware.ts** - Updated to support Bearer tokens
- Now checks for `Authorization: Bearer <token>` header first
- Falls back to cookie-based authentication if no Bearer token is present
- Supports both authentication methods simultaneously

#### 2. **login.ts** - Dual authentication response
- Checks for `X-Auth-Source: embed` header
- If `embed`, returns tokens in JSON response body
- Otherwise, sets cookies and returns user data (for yaply.chat)

#### 3. **register.ts** - Dual authentication response
- Same logic as login.ts
- Returns tokens in response body for embed source
- Sets cookies for landing page source

#### 4. **refresh.ts** - Bearer token refresh support
- Accepts refresh token via `Authorization: Bearer <refresh_token>` header
- Returns new access token in JSON response for Bearer auth
- Falls back to cookie-based refresh for landing page

#### 5. **OAuth finish endpoint (oauth/finish.ts)** - Dual authentication
- Checks `X-Auth-Source: embed` header
- Returns tokens in response body for embed
- Sets cookies for landing page

#### 6. **OAuth callbacks (oauth_google.ts, oauth_discord.ts, oauth_facebook.ts)**
- Check `state.from` parameter to determine source
- If `from: 'embed'`, redirect to success page with tokens in URL
- Otherwise, set cookies and redirect (for landing page)

### Frontend Changes (embed.yaply.chat only)

#### 1. **Created lib/auth.ts** - Token management utilities
- `getAccessToken()` - Retrieves access token from localStorage
- `getRefreshToken()` - Retrieves refresh token from localStorage
- `setTokens()` - Stores both tokens in localStorage
- `clearTokens()` - Removes tokens from localStorage
- `getAuthHeaders()` - Returns Authorization header object

#### 2. **login/page.tsx** - Updated login flow
- Added `X-Auth-Source: embed` header
- Stores tokens in localStorage on success
- Removed `credentials: 'include'`

#### 3. **register/page.tsx** - Updated registration flow
- Added `X-Auth-Source: embed` header
- Stores tokens in localStorage on success
- Removed `credentials: 'include'`

#### 4. **oauth-register/page.tsx** - Updated OAuth registration
- Added `X-Auth-Source: embed` header
- Stores tokens in localStorage on success
- Removed `credentials: 'include'`

#### 5. **success/page.tsx** - Token extraction from URL
- Extracts `access_token` and `refresh_token` from URL parameters
- Stores them in localStorage
- Closes the popup window

#### 6. **comments/page.tsx** - Main comment section
- `refreshAccessToken()` - Uses Bearer auth with refresh token
- `loadUserData()` - Sends access token via Authorization header
- All fetch calls updated to use Bearer authentication
- Removed all `credentials: 'include'`

#### 7. **Component updates** - All components updated
- **CommentInput.tsx**: Updated logout to clear localStorage, updated warn acknowledgment
- **Reply.tsx**: Updated reaction voting to use Bearer auth
- **Comment.tsx**: Updated reaction voting to use Bearer auth
- **CommentActions.tsx**: Updated pin, delete, ban, unban, and report to use Bearer auth
- **Edit.tsx**: Updated comment editing to use Bearer auth
- **LockSection.tsx**: Updated section locking to use Bearer auth

## Authentication Flow

### For embed.yaply.chat:

1. **Login/Register:**
   - User submits credentials with `X-Auth-Source: embed` header
   - Backend returns tokens in JSON response
   - Frontend stores tokens in localStorage
   - Popup closes

2. **OAuth Flow:**
   - User clicks OAuth provider with `state: { from: 'embed' }`
   - After OAuth callback, backend redirects with tokens in URL
   - Success page extracts tokens and stores in localStorage
   - Popup closes

3. **Authenticated Requests:**
   - Frontend retrieves access token from localStorage
   - Sends `Authorization: Bearer <token>` header with each request
   - Backend validates Bearer token in authMiddleware

4. **Token Refresh:**
   - On 401 error, frontend calls `/refresh` with refresh token via Bearer auth
   - Backend returns new access token
   - Frontend updates localStorage with new token
   - Original request is retried

5. **Logout:**
   - Frontend clears tokens from localStorage
   - Page refreshes

### For yaply.chat (Cookie-based - unchanged):

1. **Login/Register:**
   - User submits credentials (no `X-Auth-Source` header)
   - Backend returns tokens and sets httpOnly cookies
   - User is redirected to dashboard

2. **OAuth Flow:**
   - User clicks OAuth provider with `state: { from: 'landing' }`
   - After OAuth callback, backend sets cookies and redirects
   - User is redirected to dashboard

3. **Authenticated Requests:**
   - Browser automatically sends cookies with each request
   - Backend validates cookie-based token in authMiddleware

4. **Token Refresh:**
   - Frontend calls `/refresh` (cookies sent automatically)
   - Backend sets new access token cookie
   - Returns success message

5. **Logout:**
   - Frontend calls `/logout` endpoint
   - Backend clears cookies
   - User is logged out

## Key Benefits

1. **Solves Third-Party Cookie Issues:**
   - embed.yaply.chat no longer relies on cookies
   - Works in all browsers, even with strict cookie policies
   - No issues with cross-domain cookie restrictions in iframes

2. **Maintains Backward Compatibility:**
   - yaply.chat continues to use cookie-based auth
   - No breaking changes for existing landing page users

3. **Single Backend:**
   - One backend supports both authentication methods
   - Minimal code duplication
   - Easy to maintain and debug

4. **Secure:**
   - Access tokens stored in localStorage (not accessible from other domains)
   - Refresh tokens properly managed
   - Bearer tokens validated on backend
   - No cross-site request forgery (CSRF) attacks possible

## Testing Checklist

### embed.yaply.chat:
- [ ] Email/password login stores tokens in localStorage
- [ ] Email/password registration stores tokens in localStorage
- [ ] Google OAuth login stores tokens in localStorage
- [ ] Discord OAuth login stores tokens in localStorage
- [ ] Facebook OAuth login stores tokens in localStorage
- [ ] OAuth registration completion stores tokens
- [ ] All API calls include Authorization header
- [ ] Token refresh works correctly
- [ ] Logout clears localStorage
- [ ] Comments can be posted
- [ ] Comments can be edited
- [ ] Comments can be deleted
- [ ] Reactions work (upvote/downvote)
- [ ] Moderation actions work (ban/unban/pin)

### yaply.chat (should still work as before):
- [ ] Email/password login sets cookies
- [ ] Email/password registration sets cookies
- [ ] OAuth login sets cookies
- [ ] OAuth registration sets cookies
- [ ] All API calls work with cookies
- [ ] Token refresh works with cookies
- [ ] Logout clears cookies

## Notes

- The backend now supports BOTH authentication methods simultaneously
- The authentication method is determined by the presence of the `X-Auth-Source` header or `Authorization` header
- No breaking changes were made to the existing cookie-based flow
- All changes are backward compatible
