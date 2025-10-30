# Authentication System Implementation

## Overview

A complete login system with email and password authentication has been implemented for the TanStack Start application. The system integrates with MongoDB for user and identity management.

## Components Created

### Server-Side (Backend)

1. **`src/server/db.ts`** - Database connection management
   - MongoDB connection pooling
   - Centralized database initialization

2. **`src/server/auth.ts`** - Authentication logic
   - Password verification using bcryptjs
   - User lookup by email
   - Authentication function that validates credentials against MongoDB

3. **`src/server/auth-fns.ts`** - Server functions exposed to client
   - `loginServerFn` - Handles login requests
   - `logoutServerFn` - Handles logout
   - `getCurrentUserServerFn` - Placeholder for session validation

### Client-Side (Frontend)

1. **`src/contexts/AuthContext.tsx`** - Authentication state management
   - React Context for managing user state
   - `useAuth()` hook for accessing auth state
   - `AuthProvider` component for wrapping the app
   - Stores user data in localStorage for persistence

2. **`src/routes/login.tsx`** - Login page component
   - Email and password input fields
   - Form validation
   - Error messaging
   - Loading states

3. **`src/components/ProtectedRoute.tsx`** - Route protection
   - Automatically redirects unauthenticated users to login
   - Used by the root layout

4. **`src/components/Header.tsx`** (Updated)
   - Added user display with name
   - Added logout button with LogOut icon
   - Logout functionality integrated

5. **`src/routes/__root.tsx`** (Updated)
   - Wrapped entire app with `AuthProvider`
   - Added conditional rendering for login route
   - Hides header on login page
   - Protects all routes except /login

## How It Works

### Authentication Flow

1. **Login**: User enters email and password on `/login`
2. **Verification**: Server function queries MongoDB to find user by email
3. **Password Check**: Bcrypt compares plaintext password with stored hash
4. **Success**: User data is returned and stored in context + localStorage
5. **Redirect**: User is redirected to homepage after successful login
6. **Protected Routes**: Other routes automatically redirect unauthenticated users to login

### Data Structure

**Users Collection** (`_id`, `name`, `roles`, `isActive`)
```json
{
  "_id": "2zmgpvg9eJzOOrYYK49T4qqIBTo",
  "isActive": true,
  "name": "kelle",
  "roles": ["admin"]
}
```

**Identities Collection** (`_id`, `provider`, `identity`, `user`, `password`)
```json
{
  "_id": "2zmgq7w6zbjyA0r2FNUFyueKcPL",
  "provider": "email",
  "identity": "buraktt@gmail.com",
  "user": "2zmgpvg9eJzOOrYYK49T4qqIBTo",
  "password": "BCRYPT_HASHED_PASSWORD"
}
```

## Features

✅ Email + Password authentication
✅ MongoDB integration for users and identities
✅ Bcrypt password hashing verification
✅ Persistent login state (localStorage)
✅ Protected routes - automatic redirect to login
✅ User profile display in header
✅ Logout functionality
✅ Error handling and validation
✅ Loading states during authentication

## Usage

### For Users
1. Navigate to `http://localhost:3000/login`
2. Enter email and password
3. Click "Sign In"
4. Upon success, redirected to home page
5. Click logout button in header to sign out

### For Developers

**Using the auth context in components:**
```tsx
import { useAuth } from '@/contexts/AuthContext'

function MyComponent() {
  const { user, logout, login, isLoading, error } = useAuth()

  // Access user information
  if (user) {
    console.log(user.name, user.roles, user._id)
  }
}
```

**Protecting a route:**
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

## Environment Variables

Ensure your `.env` file contains:
```
MONGO_URI=mongodb://192.168.1.32:27017
DB_NAME=elek_api
```

## Dependencies Added

- `bcryptjs` - Password hashing and comparison
- `mongodb` - MongoDB driver for Node.js
- `cookie` - Cookie management utilities

## Next Steps (Optional Enhancements)

1. Add session/token-based authentication (JWT)
2. Implement refresh tokens
3. Add role-based access control (RBAC)
4. Create admin dashboard
5. Add user profile management
6. Implement password reset functionality
7. Add email verification
8. Implement rate limiting on login attempts
