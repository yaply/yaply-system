# Authentication Flow Guide

## Current Issues

The current authentication system uses cookie-based authentication with `Set-Cookie` headers combined with redirect responses. This causes issues in production because:
1. `embed.yaply.chat` and `api.yaply.chat` are different subdomains
2. Browsers block third-party cookies in iframes
3. The redirect response prevents cookies from being set properly in cross-origin scenarios

## Yaply.chat (Landing Page) - Cookie-Based Authentication Flow

### Recommended Flow for yaply.chat

**Current Issues:**
- Combining `Set-Cookie` headers with redirect responses can be problematic
- Cookies may not be set reliably before the redirect occurs

**Recommended Solution:**

1. **Login/Register Request:**
   - User submits credentials to `api.yaply.chat/api/auth/login` or `/register`
   - Backend validates credentials
   - Backend returns JSON response with tokens in the response body (NOT as cookies yet)
   ```json
   {
     "access_token": "...",
     "refresh_token": "...",
     "user": {...}
   }
   ```

2. **Frontend Token Storage:**
   - Frontend receives the tokens in the response
   - Frontend makes a follow-up request to a new endpoint: `/api/auth/set-cookies`
   - This endpoint accepts tokens in the request body and sets them as httpOnly cookies
   - After successful cookie setting, frontend redirects to `/dashboard`

3. **OAuth Flow:**
   - User clicks OAuth provider button
   - Redirected to OAuth provider
   - After OAuth provider authentication, callback goes to backend
   - Backend validates OAuth response
   - For existing users: Backend generates tokens and includes them as URL parameters in redirect
   - Frontend success page receives tokens from URL, calls `/api/auth/set-cookies`, then redirects
   - For new users: Redirect to registration completion page with temp token
   - After registration completion, same flow as existing users

**Benefits:**
- Separates cookie-setting from business logic
- No simultaneous Set-Cookie + Redirect
- More reliable cookie setting
- Better error handling

### Implementation Steps for yaply.chat

1. Modify `/api/auth/login` and `/api/auth/register`:
   - Remove `res.cookie()` calls
   - Return tokens in JSON response body

2. Create/modify `/api/auth/set-cookies`:
   - Accept `access_token` and `refresh_token` in request body
   - Set them as httpOnly cookies with appropriate settings
   - Use `sameSite: 'lax'` for same-site requests

3. Modify OAuth callbacks (`/api/auth/oauth/*/callback`):
   - For existing users, redirect to success page with tokens as URL parameters
   - Frontend success page extracts tokens and calls `/api/auth/set-cookies`

4. Frontend changes:
   - After login/register success, extract tokens from response
   - Call `/api/auth/set-cookies` with tokens
   - After successful cookie setting, redirect to dashboard

## Embed.yaply.chat - Bearer Token Authentication Flow

### New Flow for embed.yaply.chat

**Solution: Bearer Token Authentication with LocalStorage**

1. **Login/Register Request:**
   - User submits credentials to `api.yaply.chat/api/auth/login` or `/register`
   - Request includes a header or query parameter indicating the source: `X-Auth-Source: embed`
   - Backend validates credentials
   - Backend returns JSON response with tokens:
   ```json
   {
     "access_token": "...",
     "refresh_token": "...",
     "user": {...}
   }
   ```

2. **Frontend Token Storage:**
   - Frontend receives tokens in response
   - Stores both tokens in localStorage
   ```javascript
   localStorage.setItem('access_token', access_token);
   localStorage.setItem('refresh_token', refresh_token);
   ```

3. **Authenticated Requests:**
   - Every request to the backend includes the access token in the Authorization header:
   ```javascript
   headers: {
     'Authorization': `Bearer ${localStorage.getItem('access_token')}`
   }
   ```
   - Remove `credentials: 'include'` from fetch requests

4. **Token Refresh:**
   - Before each request, or when a 401 is received, call `/api/auth/refresh`
   - Send refresh_token via Bearer Authentication:
   ```javascript
   headers: {
     'Authorization': `Bearer ${localStorage.getItem('refresh_token')}`
   }
   ```
   - Backend validates refresh token and returns new access token
   - Frontend updates localStorage with new access token

5. **OAuth Flow:**
   - User clicks OAuth provider button with `state` parameter: `{ from: 'embed' }`
   - After OAuth callback, backend detects `from: 'embed'` in state
   - Backend redirects to success page with tokens as URL parameters:
   ```
   /auth/success?access_token=...&refresh_token=...
   ```
   - Success page extracts tokens and stores them in localStorage
   - Pop-up closes and parent window refreshes

### Implementation Steps for embed.yaply.chat

1. **Backend Changes:**

   a. Modify `authMiddleware.ts`:
      - Check for `Authorization` header first
      - If present and starts with "Bearer ", extract token
      - Verify token and set `req.user`
      - Fall back to cookie-based auth if no Authorization header

   b. Modify `/api/auth/login`:
      - Check for `X-Auth-Source` header
      - If value is "embed", return tokens in response body (no cookies)
      - Otherwise, return tokens for cookie-setting flow

   c. Modify `/api/auth/register`:
      - Same logic as login

   d. Modify `/api/auth/refresh`:
      - Check for `Authorization` header with Bearer token
      - If present, verify refresh token from header
      - Return new access token in response body (not as cookie)
      - Fall back to cookie-based flow if no Authorization header

   e. Modify OAuth callbacks:
      - Check `state.from` parameter
      - If "embed", redirect with tokens in URL instead of setting cookies
      - If "landing", use cookie-setting redirect flow

   f. Modify `/api/auth/oauth/finish`:
      - Check for `X-Auth-Source` header
      - Return tokens in response body instead of setting cookies if source is "embed"

2. **Frontend Changes:**

   a. Create auth utility functions:
   ```javascript
   // lib/auth.ts
   export function getAccessToken() {
     return localStorage.getItem('access_token');
   }
   
   export function getRefreshToken() {
     return localStorage.getItem('refresh_token');
   }
   
   export function setTokens(accessToken, refreshToken) {
     localStorage.setItem('access_token', accessToken);
     localStorage.setItem('refresh_token', refreshToken);
   }
   
   export function clearTokens() {
     localStorage.removeItem('access_token');
     localStorage.removeItem('refresh_token');
   }
   
   export function getAuthHeaders() {
     const token = getAccessToken();
     return token ? { 'Authorization': `Bearer ${token}` } : {};
   }
   ```

   b. Modify login page (`/auth/login/page.tsx`):
      - After successful login, extract tokens from response
      - Store in localStorage
      - Close window

   c. Modify register page (`/auth/register/page.tsx`):
      - Same as login page

   d. Modify OAuth register page (`/auth/oauth-register/page.tsx`):
      - Add `X-Auth-Source: embed` header
      - Store tokens from response in localStorage

   e. Modify success page (`/auth/success/page.tsx`):
      - Extract tokens from URL parameters
      - Store in localStorage
      - Close window

   f. Modify all API calls in comment section:
      - Remove `credentials: 'include'`
      - Add `Authorization` header with Bearer token
      - Implement automatic token refresh on 401 responses

   g. Modify `refreshAccessToken`:
      - Use Bearer authentication with refresh token
      - Update localStorage with new access token

   h. Modify `loadUserData`:
      - Use Bearer authentication
      - Remove cookie-based approach

## Summary

- **yaply.chat**: Cookie-based with separated cookie-setting step
- **embed.yaply.chat**: Bearer token with localStorage
- **Backend**: Supports both authentication methods
- **authMiddleware**: Checks Authorization header first, falls back to cookies
- **All auth endpoints**: Support both flows based on `X-Auth-Source` header or state parameter
