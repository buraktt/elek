# 🔐 Authentication System - Quick Reference

## 📋 Files Created/Modified

### New Files Created
```
src/server/
  ├── auth.ts                    # Core authentication logic
  ├── auth-fns.ts                # Server functions (RPC endpoints)
  ├── db.ts                      # MongoDB connection
  └── generate-hash.ts           # Bcrypt hash generator

src/contexts/
  └── AuthContext.tsx            # Auth state management

src/components/
  └── ProtectedRoute.tsx         # Route protection wrapper

src/routes/
  └── login.tsx                  # Login page

DOCUMENTATION
  ├── AUTH_IMPLEMENTATION.md     # Implementation details
  ├── LOGIN_SETUP.md            # Setup & testing guide
  ├── IMPLEMENTATION_SUMMARY.md  # Complete summary
  └── ARCHITECTURE.md           # System architecture
```

### Modified Files
```
src/components/Header.tsx       # Added user info + logout
src/routes/__root.tsx           # Added AuthProvider
```

## 🚀 Quick Start (5 Minutes)

### 1. Dependencies ✅ (Already installed)
```bash
bcryptjs, mongodb, cookie
```

### 2. Create Test User in MongoDB
```javascript
// users collection
{
  "_id": "test_user_1",
  "name": "Test User",
  "roles": ["admin"],
  "isActive": true
}

// identities collection
{
  "_id": "test_identity_1",
  "provider": "email",
  "identity": "test@example.com",
  "user": "test_user_1",
  "password": "$2a$10$N9qo8uLOickgx2ZMRZoHy.generate_with_script"
}
```

### 3. Generate Password Hash
```bash
# Edit plaintext password in file, then run:
node src/server/generate-hash.ts
```

### 4. Start Server
```bash
npm run dev
# Opens http://localhost:3000
```

### 5. Login
- URL: http://localhost:3000/login
- Email: test@example.com
- Password: password123

## 🎯 Key Features

| Feature | Location | Status |
|---------|----------|--------|
| Email/Password Login | `login.tsx` | ✅ |
| Password Hashing | `auth.ts` | ✅ |
| MongoDB Integration | `db.ts` + `auth.ts` | ✅ |
| Session Persistence | `AuthContext.tsx` | ✅ |
| Route Protection | `__root.tsx` + `ProtectedRoute.tsx` | ✅ |
| User Display | `Header.tsx` | ✅ |
| Logout Button | `Header.tsx` | ✅ |
| Error Handling | All files | ✅ |

## 💻 Code Snippets

### Use Auth in Components
```tsx
import { useAuth } from '@/contexts/AuthContext'

function MyComponent() {
  const { user, login, logout, isLoading, error } = useAuth()
  // user?.name, user?.roles, user?._id
}
```

### Protect a Route
```tsx
import { ProtectedRoute } from '@/components/ProtectedRoute'

export const Route = createFileRoute('/protected')({
  component: () => (
    <ProtectedRoute>
      <YourComponent />
    </ProtectedRoute>
  ),
})
```

### Check Permissions
```tsx
const { user } = useAuth()

if (user?.roles.includes('admin')) {
  // Show admin features
}
```

## 🗄️ MongoDB Structure

### Connection
- Uses: `MONGO_URI` and `DB_NAME` from `.env`
- Pool: Cached connection with reuse

### Collections
```
users
  ├─ _id: string (unique ID)
  ├─ name: string
  ├─ roles: string[] (e.g., ["admin"])
  └─ isActive: boolean

identities
  ├─ _id: string
  ├─ provider: "email"
  ├─ identity: string (email address)
  ├─ user: string (references users._id)
  └─ password: string (bcrypt hash)
```

## 🔑 Important Functions

### Server-Side
```typescript
// src/server/auth.ts
authenticateUser(email, password)     // Main auth function
verifyPassword(plain, hash)           // Bcrypt comparison
findUserByEmail(email)                // DB lookup
formatUser(user)                      // Format response

// src/server/auth-fns.ts
loginServerFn({ data: { email, password } })
logoutServerFn()
getCurrentUserServerFn()
```

### Client-Side
```typescript
// src/contexts/AuthContext.tsx
useAuth()                              // Access auth state
// Returns: { user, isLoading, error, login, logout, clearError }

AuthProvider                           // Wrapper component
```

## 🔐 Security Features

✅ Bcryptjs password hashing (10 rounds)
✅ Server-side authentication validation
✅ User active status check
✅ Type-safe with TypeScript
✅ Protected routes with redirects
✅ Persistent session with localStorage

⚠️ For production, add:
- JWT tokens
- HTTP-only secure cookies
- HTTPS enforcement
- Rate limiting
- CSRF protection
- Session timeout

## 🧪 Testing Checklist

- [ ] Can access /login without auth
- [ ] Login with valid credentials works
- [ ] Login with invalid credentials shows error
- [ ] User name appears in header after login
- [ ] Logout button works
- [ ] Redirect to /login when not authenticated
- [ ] Session persists after page refresh
- [ ] Error messages display properly

## ❌ Troubleshooting

| Problem | Solution |
|---------|----------|
| "Cannot find module 'bcryptjs'" | `npm install bcryptjs` |
| Cannot connect to MongoDB | Check `.env` MONGO_URI |
| Login always fails | Verify user in DB and password hash |
| User not staying logged in | Check localStorage is enabled |
| Logout button not showing | Ensure login was successful |

## 📚 Related Files

- **IMPLEMENTATION_SUMMARY.md** - Complete implementation guide
- **LOGIN_SETUP.md** - Detailed setup and testing
- **AUTH_IMPLEMENTATION.md** - Technical implementation details
- **ARCHITECTURE.md** - System architecture diagrams

## 🎓 Learning Resources

1. **Bcryptjs**: https://github.com/dcodeIO/bcrypt.js
2. **MongoDB Driver**: https://github.com/mongodb/node-mongodb-native
3. **TanStack Start**: https://tanstack.com/start
4. **TanStack Router**: https://tanstack.com/router

## 📞 Quick Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Generate bcrypt hash
node src/server/generate-hash.ts

# Build for production
npm run build

# Run tests
npm run test
```

## 🎯 Common Tasks

### Add a new protected page
1. Create `src/routes/mypage.tsx`
2. Wrap component with `<ProtectedRoute>`
3. Component automatically protected

### Check if user has role
```tsx
if (user?.roles.includes('admin')) { /* ... */ }
```

### Handle login error
```tsx
try {
  await login(email, password)
} catch (err) {
  // Error already set in context
}
```

### Clear error message
```tsx
const { clearError } = useAuth()
clearError()
```

---

**Status**: ✅ Ready to Use
**Last Updated**: October 30, 2025
**Version**: 1.0.0
