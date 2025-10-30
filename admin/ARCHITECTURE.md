# Authentication System Architecture

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER BROWSER                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. User visits http://localhost:3000                          │
│     ↓                                                           │
│  2. <AuthProvider> wraps entire app                            │
│     ↓                                                           │
│  3. useAuth() checks localStorage for saved user               │
│     ├─ If user exists: ✓ Render protected content             │
│     └─ If no user: Redirect to /login                         │
│                                                                 │
│  4. User enters email & password on <LoginPage>               │
│     ↓                                                           │
│  5. Form submission calls loginServerFn({email, password})    │
│                                                                 │
└────────────────┬────────────────────────────────────────────────┘
                 │ Network Request (RPC)
                 ↓
┌─────────────────────────────────────────────────────────────────┐
│                     TANSTACK START SERVER                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  loginServerFn handler receives {email, password}             │
│     ↓                                                           │
│  Calls authenticateUser(email, password)                      │
│     ↓                                                           │
│  findUserByEmail(email)                                        │
│     └─ Queries MongoDB identities collection                  │
│     └─ If found, links to users collection                    │
│     └─ Returns {user, identity}                               │
│                                                                 │
│  verifyPassword(plaintext, hash)                              │
│     └─ Uses bcryptjs.compare()                                │
│     └─ Returns true/false                                     │
│                                                                 │
│  If valid:                                                     │
│     └─ Check user.isActive === true                           │
│     └─ Return formatted user object                           │
│  Else:                                                         │
│     └─ Throw error: "Invalid email or password"               │
│                                                                 │
└────────────────┬────────────────────────────────────────────────┘
                 │ Response {user} or {error}
                 ↓
┌─────────────────────────────────────────────────────────────────┐
│                         USER BROWSER                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  loginServerFn completes:                                      │
│     ↓                                                           │
│  Success → setUser(userData)                                  │
│     ├─ Save to localStorage                                   │
│     ├─ Update context state                                   │
│     └─ Redirect to /                                          │
│                                                                 │
│  Error → setError(message)                                    │
│     └─ Display error on login page                            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Component Hierarchy

```
<AuthProvider>
  │
  ├─ RootDocument (shellComponent)
  │  │
  │  └─ <html>
  │     ├─ <head>
  │     └─ <body>
  │        ├─ <RootLayout>
  │        │  ├─ <Header>         (shows user info + logout button)
  │        │  ├─ ProtectedRoute   (redirects if not authenticated)
  │        │  ├─ {children}       (current route component)
  │        │  └─ <TanStackDevtools>
  │        │
  │        └─ <Scripts>
  │
  └─ Routes
     ├─ /login      → <LoginPage>
     ├─ /           → <HomePage>      (protected)
     ├─ /demo/*     → Various demos   (protected)
     └─ ...
```

## State Management Flow

```
┌─────────────────────────────────────────┐
│     AuthContext State                   │
├─────────────────────────────────────────┤
│                                         │
│  user: User | null                     │
│  isLoading: boolean                    │
│  error: string | null                  │
│                                         │
│  Methods:                              │
│  ├─ login(email, password)             │
│  ├─ logout()                           │
│  └─ clearError()                       │
│                                         │
└────────────┬────────────────────────────┘
             │
             ├─ Stored in: localStorage
             └─ Used by: useAuth() hook
                ├─ Header component
                ├─ LoginPage component
                ├─ ProtectedRoute component
                └─ Any other component
```

## MongoDB Collections Structure

```
┌──────────────────────────┐    ┌──────────────────────────┐
│  users collection        │    │  identities collection   │
├──────────────────────────┤    ├──────────────────────────┤
│                          │    │                          │
│ _id: ObjectId            │◄───┤ user: ObjectId (FK)      │
│ name: String             │    │ _id: ObjectId            │
│ roles: Array[String]     │    │ provider: "email"        │
│ isActive: Boolean        │    │ identity: "email@..."    │
│                          │    │ password: "bcrypt_hash"  │
│                          │    │                          │
└──────────────────────────┘    └──────────────────────────┘
```

## Authentication Process

```
START
  │
  ├─ User navigates to /login
  │
  ├─ Input: email, password
  │
  ├─ Call: loginServerFn({email, password})
  │
  ├─ Server:
  │  │
  │  ├─ Query identities for matching email
  │  │  ├─ Found: Get user reference
  │  │  └─ Not found: Return error
  │  │
  │  ├─ Query users for the referenced user ID
  │  │  ├─ Found & isActive: Continue
  │  │  └─ Not active: Return error
  │  │
  │  ├─ bcryptjs.compare(plainPassword, hashedPassword)
  │  │  ├─ Match: Success
  │  │  └─ No match: Return error
  │  │
  │  └─ Return formatted user object
  │
  ├─ Client:
  │  │
  │  ├─ Catch errors: Display to user
  │  │
  │  ├─ On success:
  │  │  ├─ setUser(userData)
  │  │  ├─ localStorage.setItem('auth_user', user)
  │  │  ├─ Navigate to /
  │  │  └─ <Header> shows user name
  │  │
  │  └─ Header updates to show:
  │     ├─ User name
  │     └─ Logout button
  │
  ├─ User can now access protected routes
  │
  ├─ On logout:
  │  ├─ setUser(null)
  │  ├─ localStorage.removeItem('auth_user')
  │  └─ Navigate to /login
  │
  └─ END
```

## File Dependencies

```
src/server/
├── db.ts                 (Database connection)
├── auth.ts              (Core logic)
│   └── imports: db.ts, bcryptjs, mongodb
└── auth-fns.ts          (Server functions)
    └── imports: auth.ts, @tanstack/react-start

src/contexts/
└── AuthContext.tsx      (Auth state)
    ├── imports: auth-fns.ts
    └── provides: useAuth() hook

src/components/
├── Header.tsx
│   └── imports: AuthContext
└── ProtectedRoute.tsx
    └── imports: AuthContext

src/routes/
├── __root.tsx           (Root layout)
│   ├── imports: AuthContext, ProtectedRoute
│   └── provides: AuthProvider wrapper
└── login.tsx            (Login page)
    ├── imports: AuthContext
    └── uses: loginServerFn
```

## Security Layers

```
┌───────────────────────────────────────┐
│ 1. TypeScript Type Safety             │
│    - Strong typing throughout         │
│    - Runtime validation               │
└───────────────────────────────────────┘
           ↓
┌───────────────────────────────────────┐
│ 2. Client-Side Validation             │
│    - Email format check               │
│    - Required field validation        │
└───────────────────────────────────────┘
           ↓
┌───────────────────────────────────────┐
│ 3. Server-Side Validation             │
│    - Email/password requirements      │
│    - isActive status check            │
└───────────────────────────────────────┘
           ↓
┌───────────────────────────────────────┐
│ 4. Password Security                  │
│    - Bcryptjs hashing (10 rounds)     │
│    - Secure comparison                │
│    - No plaintext storage             │
└───────────────────────────────────────┘
           ↓
┌───────────────────────────────────────┐
│ 5. Session Management                 │
│    - localStorage persistence         │
│    - Manual logout capability         │
│    - Automatic redirects              │
└───────────────────────────────────────┘
```

## Error Handling Flow

```
Error Scenarios:
│
├─ User not found
│  └─ "Invalid email or password"
│
├─ Password incorrect
│  └─ "Invalid email or password"
│
├─ User inactive
│  └─ "User account is inactive"
│
├─ MongoDB connection error
│  └─ "An error occurred during authentication"
│
├─ Server function error
│  └─ Display error message to user
│
└─ Network error
   └─ Standard network error handling
```

## Route Protection Logic

```
When user navigates to protected route:

1. Check if pathname === '/login'
   ├─ If yes: Show login page (no header)
   └─ If no: Continue

2. Check useAuth().user
   ├─ If user exists: Render protected content
   └─ If no user: Use <ProtectedRoute>

3. <ProtectedRoute> checks user again
   ├─ If user: Render children
   └─ If no user: Redirect to /login

Result:
- Unauthenticated users always redirected to login
- Login page accessible without auth
- Once logged in, all routes available
- Logout clears session and redirects
```
