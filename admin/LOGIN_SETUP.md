# Login System Setup & Testing Guide

## Quick Start

The login system is now fully integrated. Here's how to test it:

### 1. Ensure MongoDB is Running
```bash
# MongoDB should be running on the configured URI
# Default: mongodb://192.168.1.32:27017
```

### 2. Prepare Test Data

Insert test user data into your MongoDB:

**Users Collection:**
```javascript
db.users.insertOne({
  _id: "test_user_1",
  name: "Test User",
  roles: ["admin"],
  isActive: true
})
```

**Identities Collection:**
```javascript
db.identities.insertOne({
  _id: "test_identity_1",
  provider: "email",
  identity: "test@example.com",
  user: "test_user_1",
  password: "$2a$10$..." // Bcrypt hashed password
})
```

### 3. Generate Bcrypt Hash for Testing

To create a bcrypt hashed password:

```javascript
// In Node.js or browser console
const bcrypt = require('bcryptjs');

// Hash a password
bcrypt.hash("password123", 10).then(hash => {
  console.log("Hashed password:", hash);
  // Use this hash in the identities collection
});
```

### 4. Start Development Server

```bash
npm run dev
```

The app will be available at `http://localhost:3000`

### 5. Test the Login Flow

1. Navigate to `http://localhost:3000`
2. You should automatically be redirected to `/login`
3. Enter your test credentials:
   - Email: `test@example.com`
   - Password: `password123`
4. Click "Sign In"
5. You should see the home page with your username in the header
6. Click the logout button (LogOut icon) to sign out

### 6. Verification Points

- ✅ Login page shows without authentication
- ✅ Home page is protected (redirects to login if not authenticated)
- ✅ User name appears in header after login
- ✅ Logout button clears session and redirects to login
- ✅ Page refresh maintains login state (localStorage)
- ✅ Error messages display for invalid credentials

## Project Structure

```
src/
├── server/
│   ├── auth.ts              # Core authentication logic
│   ├── auth-fns.ts          # Server functions (API endpoints)
│   └── db.ts                # MongoDB connection
├── contexts/
│   └── AuthContext.tsx      # Auth state management
├── components/
│   ├── Header.tsx           # Updated with user/logout
│   └── ProtectedRoute.tsx   # Route protection wrapper
└── routes/
    ├── __root.tsx           # Updated with AuthProvider
    ├── login.tsx            # Login page
    └── index.tsx            # Home (protected)
```

## Key Features Implemented

1. **Email/Password Login** - Secure authentication with bcryptjs
2. **MongoDB Integration** - Users and Identities collections
3. **Session Persistence** - localStorage-based session management
4. **Protected Routes** - Automatic redirect for unauthenticated users
5. **User Display** - Shows logged-in user name in header
6. **Logout** - Clears session and returns to login
7. **Error Handling** - Displays validation and authentication errors
8. **Loading States** - Visual feedback during authentication

## Troubleshooting

### "Invalid email or password" but credentials look correct
- Verify the password in the database is properly bcrypt hashed
- Check that user is marked as `isActive: true`
- Ensure email matches exactly (case-sensitive check your code)

### "Cannot connect to MongoDB"
- Verify `MONGO_URI` in `.env` file
- Ensure MongoDB server is running
- Check network connectivity to MongoDB host

### Login page doesn't appear
- Clear browser cache/localStorage
- Hard refresh the page (Cmd+Shift+R on Mac)
- Check browser console for JavaScript errors

### User stays logged out after page refresh
- Check that localStorage is enabled in browser
- Verify there are no console errors during load

## Advanced Usage

### Extend with Additional User Data
Update the `User` interface in `src/server/auth.ts` to include more fields.

### Add Role-Based Access Control
Use `user.roles` array to check permissions:
```tsx
if (user?.roles.includes('admin')) {
  // Show admin features
}
```

### Implement JWT Tokens
Replace localStorage with secure HTTP-only cookies and JWT tokens for production.

## Security Considerations

⚠️ **Current Implementation (Development)**
- Uses localStorage for session persistence
- No HTTPS requirement in development
- No rate limiting on login attempts

✅ **For Production**
- Use secure HTTP-only cookies
- Implement JWT with refresh tokens
- Add rate limiting and account lockout
- Use HTTPS only
- Add CSRF protection
- Implement session timeout
- Hash and salt passwords (already using bcryptjs ✓)
