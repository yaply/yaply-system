# 🚀 Quick Reference - OAuth Cookie Fix

## ⚡ TL;DR

**Problem**: Cookies set during redirects don't persist  
**Solution**: Pass tokens in URL → Frontend POSTs to `/set-cookies` endpoint → Cookies set reliably

---

## 📁 Files Changed

### Backend (6 files)
- ✅ `backend/src/api/auth/oauth/oauth_google.ts`
- ✅ `backend/src/api/auth/oauth/oauth_discord.ts`
- ✅ `backend/src/api/auth/oauth/oauth_facebook.ts`
- ✅ `backend/src/api/auth/finish.ts`
- ✅ `backend/src/api/auth/set-cookies.ts` (NEW)
- ✅ `backend/src/api/auth/index.ts`

### Frontend (2 files)
- ✅ `frontend/src/app/auth/success/page.tsx`
- ✅ `frontend/src/app/auth/oauth-register/page.tsx`

---

## 🎯 New Endpoint

```typescript
POST /api/auth/set-cookies
Content-Type: application/json
credentials: include

Body: {
  "refresh_token": "eyJ...",
  "access_token": "eyJ..."
}

Response: {
  "message": "Cookies set successfully"
}

Sets cookies:
- refresh_token (httpOnly, secure, sameSite:none, 7 days)
- access_token (httpOnly, secure, sameSite:none, 6 hours)
```

---

## 🔄 New Flow

```
OAuth Callback → Returns tokens in URL → Frontend extracts tokens 
→ POST /set-cookies → Backend sets httpOnly cookies → Success! ✨
```

---

## ✅ Pre-Deployment Checklist

- [ ] All backend changes merged
- [ ] All frontend changes merged
- [ ] `NODE_ENV=production` set in backend
- [ ] All domains use HTTPS
- [ ] CORS configured for yaply.chat and embed.yaply.chat
- [ ] Environment variables correct:
  - [ ] `FRONTEND_URL=https://embed.yaply.chat`
  - [ ] `LANDING_PAGE_URL=https://yaply.chat`
  - [ ] `NEXT_PUBLIC_BACKEND_URL=https://api.yaply.chat`

---

## 🧪 Quick Test

1. **Open DevTools** (F12) → Network tab
2. **Login** with OAuth
3. **Look for**:
   - ✅ Request to `/api/auth/set-cookies` (status 200)
   - ✅ `Set-Cookie` headers in response
4. **Check** Application → Cookies → .yaply.chat
   - ✅ `refresh_token` (httpOnly ✓, secure ✓, sameSite:none ✓)
   - ✅ `access_token` (httpOnly ✓, secure ✓, sameSite:none ✓)

---

## 🐛 Quick Debug

### Cookies not appearing?
```bash
# Check NODE_ENV
echo $NODE_ENV  # Should be 'production'

# Check if using HTTPS
# HTTP will NOT work with sameSite:none

# Check browser console for CORS errors
```

### CORS errors?
```typescript
// Frontend fetch must include:
credentials: 'include'

// Backend must have:
cors({ origin: [...], credentials: true })
```

### Works locally but not in production?
```bash
# Ensure secure flag is true in production
secure: process.env.NODE_ENV === 'production'

# Set NODE_ENV
export NODE_ENV=production
```

---

## 📞 Debugging Commands

### Backend logs
```bash
# Watch backend logs for cookie operations
tail -f backend.log | grep "SET COOKIES"
```

### Test endpoint directly
```bash
curl -X POST https://api.yaply.chat/api/auth/set-cookies \
  -H "Content-Type: application/json" \
  -H "Origin: https://yaply.chat" \
  -d '{"refresh_token":"test","access_token":"test"}' \
  -v | grep -i "set-cookie"
```

### Browser console check
```javascript
// Check if cookies are being sent
fetch('https://api.yaply.chat/api/user/me', {
  credentials: 'include'
}).then(r => r.json()).then(console.log);
```

---

## 🎨 Cookie Settings Reference

```typescript
{
  httpOnly: true,           // ✅ Can't be accessed by JavaScript
  secure: true,             // ✅ Only sent over HTTPS
  sameSite: 'none',         // ✅ Allows cross-domain
  domain: '.yaply.chat',    // ✅ Shared across subdomains
  maxAge: 7*24*60*60*1000   // ✅ 7 days (refresh token)
}
```

---

## 📚 Documentation

- **FLOW_DIAGRAMS.md** - Visual representation of flows
- **OAUTH_COOKIE_FIX.md** - Technical deep dive
- **TESTING_GUIDE.md** - Comprehensive testing
- **README_OAUTH_FIX.md** - Complete summary

---

## 🎯 Success Criteria

✅ User can login on yaply.chat  
✅ User can login on embed.yaply.chat (popup)  
✅ New users can register  
✅ Cookies persist across page refreshes  
✅ Cookies work on all subdomains  
✅ No CORS errors  
✅ No console errors  

---

## 🆘 Need Help?

1. Check **TESTING_GUIDE.md** for detailed steps
2. Review browser DevTools → Network tab
3. Check backend logs for "SET COOKIES" messages
4. Verify environment variables
5. Ensure HTTPS is being used
6. Test with different OAuth providers

---

## 💡 Key Insight

**The Problem**: Browsers don't reliably persist cookies set during redirects

**The Solution**: Don't set cookies during redirects - use a dedicated endpoint after the redirect completes

**The Result**: Reliable cookie setting across all browsers and scenarios ✨
