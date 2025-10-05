# Testing Guide for OAuth Cookie Fix

## Quick Test Commands

### Check if cookies are being set

Open browser DevTools (F12) and run this in the console after logging in:

```javascript
// Check if cookies exist
document.cookie.split(';').forEach(c => console.log(c.trim()));

// Note: httpOnly cookies won't show here! Check Network tab instead.
```

### Test the set-cookies endpoint directly

```bash
# Test with curl (from terminal)
curl -X POST https://api.yaply.chat/api/auth/set-cookies \
  -H "Content-Type: application/json" \
  -d '{"refresh_token":"test_refresh","access_token":"test_access"}' \
  -v

# Check the response headers for Set-Cookie
```

## Browser Testing Steps

### Test 1: Login on yaply.chat (Main Site)

1. Go to `https://yaply.chat`
2. Click "Login"
3. Click "Sign in with Google" (or Discord/Facebook)
4. **Open DevTools > Network tab** (important!)
5. Authorize with OAuth provider
6. Watch the network requests:
   - Should see redirect to `/auth/success?tokens=...`
   - Should see POST to `/api/auth/set-cookies`
   - Check response headers for `Set-Cookie`
7. Go to **Application > Cookies** in DevTools
8. Check for cookies under `.yaply.chat` domain:
   - `refresh_token` (httpOnly, secure, sameSite=none)
   - `access_token` (httpOnly, secure, sameSite=none)

### Test 2: Login on embed.yaply.chat (Embed/Popup)

1. Go to `https://embed.yaply.chat`
2. Click "Login" (should open popup)
3. **In popup**: Open DevTools > Network tab
4. Click OAuth provider
5. Authorize
6. Watch network requests in popup
7. After popup closes, check main window's cookies
8. Cookies should be visible in main window under `.yaply.chat`

### Test 3: New User Registration

1. Use incognito/private window
2. Go to `https://yaply.chat/auth/register`
3. Open DevTools > Network tab
4. Click OAuth provider with email that doesn't exist
5. Should redirect to `/auth/oauth-register`
6. Enter password and submit
7. Watch for:
   - POST to `/api/auth/oauth/finish`
   - POST to `/api/auth/set-cookies`
8. Check cookies after window closes

## What to Look For

### ✅ Success Indicators

1. **Network Tab**: 
   - `set-cookies` request returns 200 OK
   - Response has `Set-Cookie` headers visible in "Raw" view

2. **Application Tab > Cookies**:
   - `refresh_token` exists
   - `access_token` exists
   - Both have:
     - Domain: `.yaply.chat`
     - Path: `/`
     - HttpOnly: ✓
     - Secure: ✓
     - SameSite: None

3. **Subsequent API Calls**:
   - Cookies are automatically sent in request headers
   - User remains logged in after page refresh

### ❌ Failure Indicators

1. **No cookies in Application tab**
2. **CORS errors in console**:
   ```
   Access to fetch at 'https://api.yaply.chat/...' has been blocked by CORS policy
   ```
3. **Set-Cookie headers missing** in Network tab
4. **User not logged in** after OAuth flow completes

## Common Issues & Fixes

### Issue 1: Cookies not appearing

**Possible causes:**
- Not using HTTPS (required for `sameSite: none`)
- `secure` flag not set to `true` in production
- CORS not configured properly

**Fix:**
```typescript
// In backend, check cookie settings:
res.cookie('token', value, {
  httpOnly: true,
  secure: true,  // MUST be true in production
  sameSite: 'none',
  domain: '.yaply.chat'
});
```

### Issue 2: CORS errors

**Possible causes:**
- Origin not in allowed list
- `credentials: 'include'` missing in fetch

**Fix:**
```typescript
// Backend CORS config (already done):
cors({
  origin: ['https://yaply.chat', 'https://embed.yaply.chat'],
  credentials: true,
})

// Frontend fetch (check all calls):
fetch(url, {
  credentials: 'include',  // MUST be included
  // ...
})
```

### Issue 3: Cookies work locally but not in production

**Possible causes:**
- `NODE_ENV` not set to `production`
- HTTP instead of HTTPS
- Wrong domain in cookie settings

**Fix:**
```bash
# Set environment variable
export NODE_ENV=production

# Or in .env file:
NODE_ENV=production
```

## Browser-Specific Tests

### Chrome/Edge
- Works well with `sameSite: none` + `secure: true`
- Check "Cookies and site data" settings aren't blocking

### Firefox
- May be stricter with third-party cookies
- Check Privacy settings > "Cookies and Site Data"
- Ensure "Cross-site tracking content" allows your domains

### Safari
- Most restrictive with cookies
- May need to adjust "Prevent cross-site tracking" settings
- Consider using different approach for Safari if needed

## Debugging Checklist

When cookies don't work, check these in order:

- [ ] **HTTPS**: All domains use HTTPS (not HTTP)
- [ ] **Environment**: `NODE_ENV=production` set correctly
- [ ] **CORS**: Origins match exactly (including https://)
- [ ] **Credentials**: All fetch calls include `credentials: 'include'`
- [ ] **Cookie attributes**: 
  - [ ] `httpOnly: true`
  - [ ] `secure: true` (in production)
  - [ ] `sameSite: 'none'`
  - [ ] `domain: '.yaply.chat'` (with leading dot)
- [ ] **Network tab**: `Set-Cookie` headers visible
- [ ] **Browser settings**: Not blocking third-party cookies
- [ ] **Domains match**: All using same root domain (yaply.chat)

## Advanced Debugging

### Log cookie operations

Add this to your backend `set-cookies.ts`:

```typescript
console.log('Setting cookies:', {
  refresh_token: refresh_token?.substring(0, 20) + '...',
  access_token: access_token?.substring(0, 20) + '...',
  domain: '.yaply.chat',
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'none'
});
```

### Monitor cookie changes

In browser console:

```javascript
// Run this before logging in
let checkInterval = setInterval(() => {
  const cookies = document.cookie;
  console.log('Cookies:', cookies || 'none visible (check httpOnly in Network tab)');
}, 1000);

// Stop checking after 10 seconds
setTimeout(() => clearInterval(checkInterval), 10000);
```

### Inspect response headers

In Network tab:
1. Click on the `set-cookies` request
2. Go to "Headers" tab
3. Scroll to "Response Headers"
4. Look for `Set-Cookie` (may appear multiple times)

Should see something like:
```
Set-Cookie: refresh_token=eyJ...; Domain=.yaply.chat; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=604800
Set-Cookie: access_token=eyJ...; Domain=.yaply.chat; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=21600
```

## If All Else Fails

If cookies still don't work after all troubleshooting:

1. **Use Browser Storage** (less secure):
   - Store tokens in `localStorage` instead
   - Not httpOnly, but works reliably
   - Include token in Authorization header

2. **Proxy Approach**:
   - Add Next.js API routes on `yaply.chat`
   - Proxy requests to `api.yaply.chat`
   - Set cookies from same domain

3. **Server-Side Sessions**:
   - Use Redis for session storage
   - Only store session ID in cookie
   - More complex but most reliable
