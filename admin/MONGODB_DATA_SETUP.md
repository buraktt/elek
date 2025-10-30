# ✅ MongoDB Data Verification Checklist

Quick checklist to verify your MongoDB data is set up correctly for login to work.

## 🔍 What to Check

### 1. Database Connection
```bash
mongosh "mongodb://192.168.1.32:27017/elek_api"
```
- [ ] Connection successful
- [ ] You're in the `elek_api` database

### 2. Collections Exist
```javascript
// In mongosh:
show collections
```
- [ ] See `users` collection
- [ ] See `identities` collection

### 3. Users Collection
```javascript
db.users.findOne()
```

Expected structure:
```json
{
  "_id": "ObjectId(...) or string",
  "name": "Your Name",
  "roles": ["admin"],
  "isActive": true
}
```

**Verify:**
- [ ] `_id` field exists (note the exact value)
- [ ] `name` is present
- [ ] `roles` is an array
- [ ] `isActive` is `true` (NOT false)

### 4. Identities Collection
```javascript
db.identities.findOne()
```

Expected structure:
```json
{
  "_id": "ObjectId(...) or string",
  "provider": "email",
  "identity": "your@email.com",
  "user": "paste_user_id_from_step_3",
  "password": "$2a$10$..."
}
```

**Verify:**
- [ ] `provider` is exactly `"email"`
- [ ] `identity` contains your test email
- [ ] `user` field matches the user `_id` from step 3
- [ ] `password` starts with `$2a$10$` (bcrypt hash)

### 5. Email Matching
```javascript
// Check if your email is in identities:
db.identities.findOne({ identity: "your@email.com" })
```
- [ ] Found the record
- [ ] No typos in email
- [ ] Matches exactly (case-sensitive)

### 6. Password Verification
```javascript
// In Node.js:
const bcrypt = require('bcryptjs');
bcrypt.compare("password123", "$2a$10$paste_your_hash_here").then(r => console.log(r))
```
- [ ] Returns `true` if password matches

---

## 📋 MongoDB Commands Reference

Copy and paste these into mongosh:

```javascript
// Show all users
db.users.find({})

// Show all identities
db.identities.find({})

// Find user by name
db.users.findOne({ name: "Your Name" })

// Find identity by email
db.identities.findOne({ identity: "your@email.com" })

// Count records
db.users.count()
db.identities.count()

// See database structure
db.getCollectionNames()

// Update user to active (if needed)
db.users.updateOne(
  { _id: ObjectId("your_user_id") },
  { $set: { isActive: true } }
)

// Update password hash (if needed)
db.identities.updateOne(
  { identity: "your@email.com" },
  { $set: { password: "new_bcrypt_hash" } }
)
```

---

## 🐛 If Data Doesn't Exist

### Add Test User

```javascript
// Create user
db.users.insertOne({
  "_id": "test_user_1",
  "name": "Test User",
  "roles": ["admin"],
  "isActive": true
})

// Create identity (adjust hash as needed)
db.identities.insertOne({
  "_id": "test_identity_1",
  "provider": "email",
  "identity": "test@example.com",
  "user": "test_user_1",
  "password": "$2a$10$N9qo8uLOickgx2ZMRZoMyK/VpEkxaJqC48qnL8dGXo4r6H/LiZ0jy"
})
```

Then test with:
- **Email**: test@example.com
- **Password**: password123

---

## 🔑 Sample Bcrypt Hashes for Testing

Hash for "password123":
```
$2a$10$N9qo8uLOickgx2ZMRZoMyK/VpEkxaJqC48qnL8dGXo4r6H/LiZ0jy
```

Hash for "test":
```
$2a$10$2UlVYg0s5PKDlY7aqvFNdOjH.8qMvP6nBFH.L9rPe6lQJVbYPb4tC
```

To generate your own:
```bash
node src/server/generate-hash.ts
```

---

## 🎯 Exact MongoDB Setup

If starting from scratch, use exactly this:

```javascript
// 1. Create users collection
db.users.insertOne({
  "_id": "test_user_1",
  "name": "Test User",
  "roles": ["admin"],
  "isActive": true
})

// 2. Create identities collection  
db.identities.insertOne({
  "_id": "test_identity_1",
  "provider": "email",
  "identity": "test@example.com",
  "user": "test_user_1",
  "password": "$2a$10$N9qo8uLOickgx2ZMRZoMyK/VpEkxaJqC48qnL8dGXo4r6H/LiZ0jy"
})

// 3. Verify
db.users.findOne()
db.identities.findOne()
```

Then log in with:
- Email: `test@example.com`
- Password: `password123`

---

## ✅ Final Verification

Before trying to login:

```javascript
// 1. Check user exists and is active
db.users.findOne() 
// Expected: { ..., isActive: true }

// 2. Check identity exists
db.identities.findOne()
// Expected: { ..., provider: "email" }

// 3. Verify they're linked correctly
const identity = db.identities.findOne()
db.users.findOne({ _id: identity.user })
// Should find the user

// 4. Verify password
const bcrypt = require('bcryptjs')
bcrypt.compare("password123", identity.password).then(r => console.log(r))
// Should print: true
```

---

**Ready to test login once all checks pass! ✅**
