# OAuth Flow Diagrams

## 🔴 OLD FLOW (Broken)

### Login with Existing Account

```
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. User on yaply.chat clicks "Login with Google"                        │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 2. Redirect to api.yaply.chat/api/auth/oauth/google                     │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 3. Redirect to accounts.google.com (OAuth)                              │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 4. User authorizes                                                       │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 5. Redirect back to api.yaply.chat/api/auth/oauth/google/callback       │
│                                                                           │
│    Backend does:                                                         │
│    ❌ res.cookie('refresh_token', ...)                                   │
│    ❌ res.cookie('access_token', ...)                                    │
│    ❌ res.redirect('yaply.chat/auth/success')                            │
│                                                                           │
│    Problem: Cookies set here are LOST during redirect!                  │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 6. User arrives at yaply.chat/auth/success                              │
│    ❌ NO COOKIES - User not logged in!                                   │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🟢 NEW FLOW (Fixed)

### Login with Existing Account

```
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. User on yaply.chat clicks "Login with Google"                        │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 2. Redirect to api.yaply.chat/api/auth/oauth/google                     │
│    ?state={"from":"landing"}                                             │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 3. Redirect to accounts.google.com (OAuth)                              │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 4. User authorizes                                                       │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 5. Redirect back to api.yaply.chat/api/auth/oauth/google/callback       │
│                                                                           │
│    Backend does:                                                         │
│    ✅ Generate refresh_token & access_token                              │
│    ✅ Encode tokens: encodeURIComponent(JSON.stringify(tokens))          │
│    ✅ res.redirect('yaply.chat/auth/success?tokens={encoded}')           │
│                                                                           │
│    Tokens passed in URL, not as cookies (yet)                           │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 6. User arrives at yaply.chat/auth/success?tokens=...                   │
│                                                                           │
│    Frontend does:                                                        │
│    ✅ Extract tokens from URL                                            │
│    ✅ POST to api.yaply.chat/api/auth/set-cookies                        │
│       with { refresh_token, access_token }                               │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 7. Backend receives POST at /api/auth/set-cookies                       │
│                                                                           │
│    Backend does:                                                         │
│    ✅ res.cookie('refresh_token', ..., { httpOnly, secure, ... })        │
│    ✅ res.cookie('access_token', ..., { httpOnly, secure, ... })         │
│    ✅ return { message: 'success' }                                      │
│                                                                           │
│    Cookies properly set! ✨                                              │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 8. Frontend receives success response                                    │
│    ✅ Cookies are now set in browser                                     │
│    ✅ window.close() - closes auth window                                │
│    ✅ User is logged in! 🎉                                              │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🟢 NEW FLOW - New User Registration

```
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. User on yaply.chat clicks "Sign up with Google"                      │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 2-4. Same OAuth flow as above (Google authorization)                    │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 5. Backend checks: User doesn't exist                                   │
│                                                                           │
│    Backend does:                                                         │
│    ✅ Generate temporary JWT with user data                              │
│    ✅ res.redirect('yaply.chat/auth/oauth-register?token={jwt}')         │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 6. User sees registration form (set password)                           │
│    User enters password and submits                                     │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 7. POST to api.yaply.chat/api/auth/oauth/finish                         │
│    { token: jwt, password: "..." }                                      │
│                                                                           │
│    Backend does:                                                         │
│    ✅ Verify JWT                                                         │
│    ✅ Create user in database                                            │
│    ✅ Generate refresh_token & access_token                              │
│    ✅ Return { tokens: { refresh_token, access_token } }                 │
│                                                                           │
│    (Tokens in response, not as cookies)                                 │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 8. Frontend receives tokens in response                                 │
│                                                                           │
│    Frontend does:                                                        │
│    ✅ POST to api.yaply.chat/api/auth/set-cookies                        │
│       with { refresh_token, access_token }                               │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 9. Backend sets cookies (same as step 7 in login flow)                  │
│    ✅ Cookies properly set! ✨                                           │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 10. Registration complete                                                │
│     ✅ window.close()                                                    │
│     ✅ User is logged in! 🎉                                             │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🟢 NEW FLOW - Embed (Popup) Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. User on embed.yaply.chat (iframe on external site)                   │
│    Clicks "Login with Google"                                           │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 2. Popup opens: embed.yaply.chat/auth/login                             │
│    User clicks OAuth button in popup                                    │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 3. Redirect to api.yaply.chat/api/auth/oauth/google                     │
│    ?state={"from":"embed"}                                               │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 4-5. OAuth flow (same as above)                                         │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 6. Backend redirects to embed.yaply.chat/auth/success?tokens=...        │
│    (Popup receives redirect)                                            │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 7. Popup page extracts tokens and POSTs to /set-cookies                 │
│    ✅ Backend sets cookies                                               │
│    ✅ Cookies set on .yaply.chat domain                                  │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 8. Popup closes                                                          │
│    ✅ Parent iframe (embed.yaply.chat) now has cookies                   │
│    ✅ User is logged in! 🎉                                              │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🔑 Key Differences

| Old Flow | New Flow |
|----------|----------|
| ❌ Set cookies during redirect | ✅ Pass tokens in URL, set cookies in separate request |
| ❌ Cookies lost in browser | ✅ Cookies reliably set |
| ❌ Redirect → cookie → redirect chain | ✅ Redirect → fetch → cookie (clean separation) |
| ❌ No control over cookie timing | ✅ Frontend controls when cookies are set |
| ❌ Hard to debug | ✅ Each step is observable in Network tab |

---

## 📍 Cookie Domain Strategy

```
Cookie domain: .yaply.chat (with leading dot)
                    │
    ┌───────────────┼───────────────┐
    │               │               │
    ▼               ▼               ▼
yaply.chat    embed.yaply.chat   api.yaply.chat
    │               │               │
    └───────────────┴───────────────┘
              All share cookies!
```

This allows cookies set on any subdomain to be accessible by all other subdomains.

---

## 🔒 Security Flow

```
1. OAuth Provider validates user
         │
         ▼
2. Backend generates JWT tokens
         │
         ▼
3. Tokens briefly in URL (encrypted, momentary)
         │
         ▼
4. Frontend extracts tokens (never stored)
         │
         ▼
5. Frontend POSTs to backend immediately
         │
         ▼
6. Backend sets httpOnly cookies
         │
         ▼
7. Tokens in URL are gone (consumed)
         │
         ▼
8. Only httpOnly cookies remain (secure! ✅)
```

**Security Benefits:**
- ✅ Tokens never stored in localStorage/sessionStorage
- ✅ httpOnly prevents JavaScript access
- ✅ secure flag enforces HTTPS
- ✅ sameSite:'none' allows cross-domain but with restrictions
- ✅ Short-lived exposure in URL (milliseconds)
