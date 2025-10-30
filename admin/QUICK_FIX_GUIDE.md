# 🎯 Quick Action Plan - Get Login Working

## ⚡ 5-Minute Action Plan

### Step 1: Restart Dev Server (30 seconds)
```bash
# Press Ctrl+C in your terminal to stop the server
# Then:
npm run dev
```
Wait for it to start (should say "Server running on http://localhost:3000")

---

### Step 2: Check Your MongoDB Data (2 minutes)

Open mongosh or MongoDB Compass and verify:

```javascript
// In mongosh console:
use elek_api

// Check 1: User exists and is ACTIVE
db.users.findOne()
// Look for: isActive: true (NOT false!)

// Check 2: Identity exists with email
db.identities.findOne()
// Look for: provider: "email" and correct email

// Check 3: User IDs match
const user = db.users.findOne()
const identity = db.identities.findOne()
console.log("User ID:", user._id)
console.log("Identity user field:", identity.user)
// These should match!
```

**If data is wrong**, see: **MONGODB_DATA_SETUP.md**

---

### Step 3: Test Login (2 minutes)

1. Open: http://localhost:3000/login
2. Enter your email and password
3. **Watch the terminal** - you should see:
   ```
   Login attempt for email: your@email.com
   Found identity, user ID: ...
   Found user: YourName Active: true
   Authentication result: SUCCESS
   ```
4. If successful, you'll be redirected home

---

### Step 4: If Login Still Fails (1 minute)

Check these in order:

**Error in terminal:**
```
Identity not found for email: your@email.com
```
→ Email not in database. Add test data using MONGODB_DATA_SETUP.md

**Error in terminal:**
```
User not found with ID: ...
```
→ User ID mismatch. Verify in MONGODB_DATA_SETUP.md

**Error in browser:**
```
Invalid email or password
```
→ Either email not found OR password hash wrong. Check MONGODB_DATA_SETUP.md

---

## 📋 Required MongoDB Records

You MUST have these two records in MongoDB:

### Record 1: User
```javascript
{
  "_id": "your_user_id",
  "name": "Your Name",
  "roles": ["admin"],
  "isActive": true  // ← MUST BE TRUE!
}
```

### Record 2: Identity
```javascript
{
  "_id": "your_identity_id",
  "provider": "email",
  "identity": "your@email.com",
  "user": "your_user_id",  // ← MUST MATCH USER _id!
  "password": "$2a$10$..."  // ← MUST BE BCRYPT HASH!
}
```

---

## 🚀 Quick Test Data

If you don't have data, paste this into mongosh:

```javascript
use elek_api

// Create test user
db.users.insertOne({
  "_id": "test_user_1",
  "name": "Test User",
  "roles": ["admin"],
  "isActive": true
})

// Create test identity
db.identities.insertOne({
  "_id": "test_identity_1",
  "provider": "email",
  "identity": "test@example.com",
  "user": "test_user_1",
  "password": "$2a$10$N9qo8uLOickgx2ZMRZoMyK/VpEkxaJqC48qnL8dGXo4r6H/LiZ0jy"
})

// Verify
db.users.findOne()
db.identities.findOne()
```

Then login with:
- **Email**: `test@example.com`
- **Password**: `password123`

---

## ✅ Checklist Before Testing

- [ ] Restarted dev server with `npm run dev`
- [ ] User exists in database with `isActive: true`
- [ ] Identity exists with `provider: "email"`
- [ ] User ID in identity matches user's `_id`
- [ ] Password is bcrypt hashed (starts with $2a$10$)
- [ ] Email and password are correct and spelled right

---

## 🆘 Still Not Working?

### Check 1: Server Logs
When you try to login, do you see these logs in the terminal?
```
Login attempt for email: ...
```

If NO → Issue is with the request being sent
If YES → Continue to Check 2

### Check 2: MongoDB Connection
```bash
mongosh "mongodb://192.168.1.32:27017/elek_api"
```
Does it connect? If NO → MongoDB isn't running

### Check 3: Test Data
```javascript
db.users.count()      // Should be > 0
db.identities.count() // Should be > 0
```
If 0 → Create test data using MONGODB_DATA_SETUP.md

### Check 4: Browser Console
Open DevTools (F12) → Console tab
Do you see any JavaScript errors in red?

---

## 📚 Detailed Guides

Once basic setup works, see these for detailed help:

- **MONGODB_DATA_SETUP.md** - MongoDB verification checklist
- **LOGIN_TROUBLESHOOTING.md** - Step-by-step debugging
- **LOGIN_ISSUE_FIXED.md** - What was fixed and why

---

## 💡 Key Points

1. **Restart server** - Always restart after code changes
2. **Check MongoDB** - Most issues are data-related
3. **Watch terminal** - Debug logs will tell you what's happening
4. **Case-sensitive** - Email addresses are case-sensitive
5. **Bcrypt hash** - Password must be bcrypt hashed

---

**Status**: ✅ Ready to Test

**Next**: Follow the 5-minute action plan above!
