# 🔧 Login Troubleshooting Guide

## ✅ Fixes Applied

I've fixed two critical issues preventing login from working:

### Issue #1: Input Validator
**Problem**: The server function wasn't properly parsing the input format
**Fix**: Updated `auth-fns.ts` to properly validate and extract email/password from the input

### Issue #2: ObjectId Conversion  
**Problem**: MongoDB lookups were failing because user IDs might be stored as strings or ObjectIds
**Fix**: Updated `auth.ts` to:
- First try looking up by string ID (as-is)
- Then try converting to ObjectId if the first attempt fails
- Added debug logging to see what's happening

---

## 🧪 How to Debug Your Login

### 1. Check Browser Console
1. Open browser DevTools (F12 or Cmd+Option+I)
2. Go to **Console** tab
3. Try logging in
4. Look for any JavaScript errors
5. Note the exact error message

### 2. Check Server Logs
1. Look at your terminal running `npm run dev`
2. After login attempt, you should see:
   ```
   Login attempt for email: your@email.com
   Found identity, user ID: xxx
   Found user: YourName Active: true
   Authentication result: SUCCESS
   ```

### 3. Common Error Messages & Solutions

#### **"Identity not found for email: your@email.com"**
- ✅ Email doesn't exist in MongoDB `identities` collection
- **Solution**: 
  - Verify email is spelled exactly right (case-sensitive)
  - Check in MongoDB: `db.identities.findOne({ identity: "your@email.com" })`
  - Make sure the email is in the `identity` field, not another field

#### **"User not found with ID: xxx"**
- ✅ The identity exists but user record is missing
- **Solution**:
  - Check the `user` field in identities collection
  - Verify that user ID exists in users collection
  - Run: `db.users.findOne({ _id: ObjectId("the_id_here") })`

#### **"Found user: YourName Active: false"**
- ✅ User exists but is marked inactive
- **Solution**:
  - Update user in MongoDB: `db.users.updateOne({ _id: ObjectId("id"), { $set: { isActive: true } })`

#### **"Invalid email or password"** (after all checks pass)
- ✅ Password hash doesn't match
- **Solution**:
  - Check if password was properly bcrypt hashed
  - Regenerate the hash: `node src/server/generate-hash.ts`
  - Update in MongoDB with new hash

#### **"Cannot connect to MongoDB"**
- ✅ MongoDB connection issue
- **Solution**:
  - Verify `.env` has correct `MONGO_URI`
  - Test connection: `mongosh "mongodb://192.168.1.32:27017"`
  - Ensure MongoDB server is running

---

## 📋 Step-by-Step Verification

Follow these steps to verify your setup:

### Step 1: Verify MongoDB Connection
```bash
# Test your MongoDB connection
mongosh "mongodb://192.168.1.32:27017/elek_api"

# In mongosh shell:
use elek_api
db.users.find({})
db.identities.find({})
```

**Expected**: See your users and identities collections with test data

### Step 2: Check User Document
```javascript
// In mongosh:
db.users.findOne({ name: "YourName" })

// Should return:
{
  _id: ObjectId("...") or "string_id",
  name: "YourName",
  roles: ["admin"],
  isActive: true
}
```

**Issues to check**:
- ✅ `isActive` is `true` (not `false`)
- ✅ `_id` is correct (copy this for the next step)

### Step 3: Check Identity Document
```javascript
// In mongosh:
db.identities.findOne({ identity: "your@email.com" })

// Should return:
{
  _id: ObjectId("...") or "string_id",
  provider: "email",
  identity: "your@email.com",
  user: "paste_the_user_id_from_step_2",
  password: "$2a$10$..." // Should start with $2a$10$
}
```

**Issues to check**:
- ✅ `provider` is exactly `"email"` (lowercase)
- ✅ `identity` matches your test email (case-sensitive)
- ✅ `user` ID matches the user document ID from Step 2
- ✅ `password` starts with `$2a$10$` (bcrypt hash)

### Step 4: Verify Password Hash
```javascript
// In Node.js or browser console:
const bcrypt = require('bcryptjs');

// Test if password matches
bcrypt.compare("password123", "$2a$10$...paste_hash_here...").then(matches => {
  console.log("Password matches:", matches);
});
```

**Expected**: `true` if password is correct

### Step 5: Test Server Function Directly
Add this to your browser console on the login page:

```javascript
// In browser console while on /login:
const { loginServerFn } = await import('/src/server/auth-fns.ts');
loginServerFn({ data: { email: "your@email.com", password: "password123" } })
  .then(user => console.log("Login success:", user))
  .catch(err => console.log("Login error:", err.message));
```

---

## 🔍 Checking Server Logs

When you submit the login form, you should see this in your terminal:

```
Login attempt for email: your@email.com
Found identity, user ID: 2zmgpvg9eJzOOrYYK49T4qqIBTo
Found user: kelle Active: true
Authentication result: SUCCESS
```

### If you see this:
```
Login attempt for email: your@email.com
Identity not found for email: your@email.com
Authentication result: FAILED Invalid email or password
```
→ **Email doesn't exist in identities collection**

### If you see this:
```
Login attempt for email: your@email.com
Found identity, user ID: 2zmgpvg9eJzOOrYYK49T4qqIBTo
User not found with ID: 2zmgpvg9eJzOOrYYK49T4qqIBTo
Authentication result: FAILED Invalid email or password
```
→ **User record missing or ID mismatch**

---

## 🐛 Data Verification Checklist

Before trying to log in, verify:

- [ ] MongoDB is running
- [ ] `.env` has correct `MONGO_URI` and `DB_NAME`
- [ ] User exists in `users` collection
  - [ ] Has `isActive: true`
  - [ ] Has `name` and `roles` fields
- [ ] Identity exists in `identities` collection
  - [ ] Has `provider: "email"`
  - [ ] `identity` field matches your test email
  - [ ] `user` field references the correct user `_id`
  - [ ] `password` field is bcrypt hashed (starts with `$2a$10$`)
- [ ] Password hash was verified with bcryptjs
- [ ] You're entering the email and password correctly (case-sensitive)

---

## 🔐 Password Hash Verification

To verify your password hash is correct:

### Option 1: Use the Generator Script
```bash
# Edit password in the script, then run:
node src/server/generate-hash.ts
```

### Option 2: Test in Node.js
```bash
node

# In Node.js REPL:
const bcrypt = require('bcryptjs');

// Generate a hash
bcrypt.hash("password123", 10).then(hash => {
  console.log("New hash:", hash);
  
  // Test it
  bcrypt.compare("password123", hash).then(matches => {
    console.log("Matches:", matches); // Should be true
  });
});
```

### Option 3: Use Online Tool
https://bcrypt.online/
- Enter your password
- Click "Hash"
- Copy the generated hash
- Update in MongoDB

---

## 📱 Testing with Browser DevTools

### Network Tab
1. Open DevTools → Network tab
2. Try logging in
3. Look for POST request to `/auth/loginServerFn` or similar
4. Check the Response:
   ```json
   {
     "error": "Invalid email or password"
   }
   ```
   or
   ```json
   {
     "_id": "...",
     "name": "...",
     "roles": ["admin"],
     "isActive": true
   }
   ```

### Console Tab
1. Open DevTools → Console
2. Try logging in
3. Check for errors:
   - Network errors
   - JavaScript errors
   - Console.log statements from server

---

## 🆘 Still Not Working?

If none of the above works, try these:

### 1. Clear Browser Cache
```javascript
// In browser console:
localStorage.clear();
sessionStorage.clear();
// Then refresh the page
```

### 2. Restart Dev Server
```bash
# In terminal:
# Press Ctrl+C to stop
# Then run:
npm run dev
```

### 3. Check MongoDB Connection
```bash
# Terminal:
mongosh "mongodb://192.168.1.32:27017/elek_api"

# Should connect without errors
```

### 4. Verify Test Data Again
```javascript
// In mongosh:
db.users.count()      // Should be > 0
db.identities.count() // Should be > 0

// Check specific user:
db.users.findOne({ name: "Test User" })
db.identities.findOne({ identity: "test@example.com" })
```

### 5. Check Environment Variables
```bash
# Verify .env file in root directory:
cat .env

# Should show:
# MONGO_URI=mongodb://192.168.1.32:27017
# DB_NAME=elek_api
```

---

## 📝 Debug Logging

The system now includes debug logging. To see it:

1. Open browser DevTools (F12)
2. Go to Console tab
3. Filter for errors (look for red text)
4. Try logging in
5. Watch for messages like:
   - `Login attempt for email: ...`
   - `Found identity, user ID: ...`
   - `Found user: ... Active: true/false`
   - `Authentication result: SUCCESS/FAILED`

---

## 🎯 Expected Flow

When login works correctly:

```
1. Enter email and password
2. Click "Sign In"
3. Form shows "Signing in..."
4. Server logs: "Login attempt for email: ..."
5. Server logs: "Found identity, user ID: ..."
6. Server logs: "Found user: ... Active: true"
7. Server logs: "Authentication result: SUCCESS"
8. User data returned to client
9. Redirected to home page
10. User name appears in header
```

---

## ✅ Success Indicators

When login is working:

- ✅ No error message on login form
- ✅ Loading state briefly shows "Signing in..."
- ✅ Redirected to home page
- ✅ User name appears in top-right of header
- ✅ Logout button is visible
- ✅ Page refresh keeps you logged in
- ✅ Other routes are now accessible

---

## 💡 Tips

- **Email is case-sensitive** - "Test@example.com" ≠ "test@example.com"
- **Check passwords carefully** - Spaces at the end count
- **MongoDB is case-sensitive** for string values
- **ObjectId vs String** - System handles both automatically
- **Bcrypt hashes are unique** - Same password = different hash each time

---

**Last updated**: After fixes to auth-fns.ts and auth.ts  
**Status**: Ready to test again with improved error logging
