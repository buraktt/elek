# Users Section - Architecture & Component Structure

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        USER INTERFACE                        │
│                    (/users route)                            │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Header with Title and Description                    │   │
│  │ Users Management | Manage and view all users         │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ FilterBar Component                                  │   │
│  │ ┌────────────────────────────────────────────────┐  │   │
│  │ │ Search Box: "Search by name..."                │  │   │
│  │ ├────────────────────────────────────────────────┤  │   │
│  │ │ Status Dropdown      Role Dropdown  Clear Btn  │  │   │
│  │ │ [All ▼]              [All Roles ▼] [Clear]    │  │   │
│  │ └────────────────────────────────────────────────┘  │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Users Table Card                                     │   │
│  │ ┌──────────────────────────────────────────────────┐│   │
│  │ │ Users List (100 users found)                     ││   │
│  │ ├──────────────────────────────────────────────────┤│   │
│  │ │ Name        │ Roles          │ Status           ││   │
│  │ │─────────────┼────────────────┼──────────────────││   │
│  │ │ John Doe    │ [admin] [user] │ ● Active        ││   │
│  │ │ Jane Smith  │ [user]         │ ○ Inactive      ││   │
│  │ │ Bob Wilson  │ [manager]      │ ● Active        ││   │
│  │ │ ...         │ ...            │ ...             ││   │
│  │ └──────────────────────────────────────────────────┘│   │
│  │                                                       │   │
│  │  Showing 1 to 20 of 100 results                      │   │
│  │  [« « ] [ < ] [ 1 ] [ 2 ] [ 3 ] [ > ] [ » » ]       │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
           │                          │
           │ (API Calls)             │ (Receives Data)
           │                          │
           ▼                          ▼
┌─────────────────────────────────────────────────────────────┐
│                    SERVER-SIDE FUNCTIONS                     │
│                   (src/server/users.ts)                      │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ getUsersList(page, pageSize, filters)                │   │
│  │  └─ BuildFilterQuery(search, status, role)          │   │
│  │     └─ Execute MongoDB query                        │   │
│  │        └─ Return paginated results                  │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ getAvailableRoles()                                  │   │
│  │  └─ Aggregate unique roles from users collection    │   │
│  │     └─ Return sorted array of roles                 │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
└─────────────────────────────────────────────────────────────┘
           │
           │ (Database Queries)
           │
           ▼
┌─────────────────────────────────────────────────────────────┐
│                      MONGODB DATABASE                        │
│                                                              │
│  users collection:                                           │
│  {                                                           │
│    _id: ObjectId(...),                                       │
│    name: "John Doe",                                         │
│    roles: ["admin", "user"],                                 │
│    isActive: true,                                           │
│    createdAt: Date(...)                                      │
│  }                                                           │
│                                                              │
│  Filter Examples:                                            │
│  - Search: { name: /john/i }                                 │
│  - Status: { isActive: true }                                │
│  - Role: { roles: { $in: ["admin"] } }                       │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Component Hierarchy

```
ProtectedRoute (Authentication Check)
  │
  └─ UsersPage
      │
      └─ UsersContent (Main Component)
          │
          ├─ FilterBar
          │   ├─ Input (Search)
          │   ├─ Select (Status)
          │   ├─ Select (Role)
          │   └─ Button (Clear)
          │
          ├─ Card (Error State - conditional)
          │   └─ AlertCircle Icon + Error Message
          │
          └─ Card (Users Table)
              ├─ CardHeader
              │   ├─ CardTitle: "Users List"
              │   └─ CardDescription: "N users found"
              │
              └─ CardContent
                  ├─ Loading State
                  │   └─ Loader Icon + "Loading users..."
                  │
                  ├─ Empty State
                  │   └─ "No users found..."
                  │
                  └─ Table
                      ├─ TableHead
                      │   ├─ Name
                      │   ├─ Roles
                      │   └─ Status
                      │
                      ├─ TableBody
                      │   ├─ UserRow 1
                      │   ├─ UserRow 2
                      │   └─ UserRow N
                      │
                      └─ Pagination
                          ├─ Results Counter
                          ├─ First Page Button
                          ├─ Previous Button
                          ├─ Page Numbers
                          ├─ Next Button
                          └─ Last Page Button
```

## State Management in UsersContent

```typescript
State Variables:
├─ page: number (current page, default: 1)
├─ pageSize: number (items per page, default: 20)
├─ search: string (name search term)
├─ isActive: boolean | "all" (status filter)
├─ role: string (role filter)
├─ users: UserListItem[] (fetched users)
├─ total: number (total user count)
├─ totalPages: number (calculated total pages)
├─ availableRoles: string[] (for role dropdown)
├─ loading: boolean (fetch in progress)
└─ error: string | null (error message)

Effect Hooks:
├─ useEffect 1: Fetch available roles on mount
└─ useEffect 2: Fetch users when filters or page changes

Event Handlers:
├─ onSearchChange(value)
├─ onIsActiveChange(value)
├─ onRoleChange(value)
├─ handlePageChange(newPage)
└─ handleClearFilters()
```

## MongoDB Query Examples

### Basic User Fetch with Pagination
```javascript
db.collection("users")
  .find({})
  .sort({ _id: -1 })
  .skip(0)
  .limit(20)
  .toArray()
```

### With Name Search (Case-Insensitive)
```javascript
db.collection("users")
  .find({ name: { $regex: "john", $options: "i" } })
  .sort({ _id: -1 })
  .skip(0)
  .limit(20)
  .toArray()
```

### With Status Filter
```javascript
db.collection("users")
  .find({ isActive: true })
  .sort({ _id: -1 })
  .skip(0)
  .limit(20)
  .toArray()
```

### With Role Filter
```javascript
db.collection("users")
  .find({ roles: { $in: ["admin"] } })
  .sort({ _id: -1 })
  .skip(0)
  .limit(20)
  .toArray()
```

### All Filters Combined
```javascript
db.collection("users")
  .find({
    name: { $regex: "john", $options: "i" },
    isActive: true,
    roles: { $in: ["admin"] }
  })
  .sort({ _id: -1 })
  .skip(20)
  .limit(20)
  .toArray()
```

### Get Unique Roles (for dropdown)
```javascript
db.collection("users")
  .aggregate([
    { $unwind: "$roles" },
    { $group: { _id: "$roles" } },
    { $sort: { _id: 1 } }
  ])
  .toArray()
```

## TypeScript Interfaces

```typescript
// From src/server/users.ts
interface UserListFilters {
  search?: string;
  isActive?: boolean | "all";
  role?: string;
}

interface UserListItem {
  _id: string;
  name: string;
  roles: string[];
  isActive: boolean;
  createdAt?: string;
}

interface UserListResponse {
  users: UserListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Pagination Props
interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  itemsPerPage: number;
  totalItems: number;
}

// Filter Bar Props
interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  isActive: boolean | "all";
  onIsActiveChange: (value: boolean | "all") => void;
  role: string;
  onRoleChange: (value: string) => void;
  availableRoles: string[];
  onClearFilters: () => void;
}
```

## User Interaction Flow

```
User Logs In
    │
    ├─→ Navigates to "Users" in sidebar
    │
    ├─→ UsersPage loads
    │   ├─ getAvailableRoles() called
    │   └─ getUsersList(1, 20, {}) called
    │
    ├─→ Table displays with 20 users
    │
    ├─→ User Types in Search Box
    │   └─ search state updates
    │      └─ useEffect triggers
    │         └─ getUsersList called with search filter
    │            └─ Table updates with filtered results
    │
    ├─→ User Changes Status Filter
    │   └─ isActive state updates
    │      └─ useEffect triggers
    │         └─ getUsersList called with status filter
    │            └─ Table updates
    │
    ├─→ User Selects Role Filter
    │   └─ role state updates
    │      └─ useEffect triggers
    │         └─ getUsersList called with role filter
    │            └─ Table updates
    │
    ├─→ User Clicks Next Page
    │   └─ page state updates to 2
    │      └─ useEffect triggers
    │         └─ getUsersList called with page: 2
    │            └─ Table updates with page 2 results
    │
    └─→ User Clicks Clear Filters
        └─ All filters reset
           └─ page reset to 1
              └─ getUsersList called with no filters
                 └─ Table returns to initial state
```

## Styling Architecture

```
Tailwind CSS Classes Organization:

Colors:
├─ Primary (Cyan): cyan-600, cyan-700
├─ Success (Green): green-100, green-800
├─ Neutral (Gray): gray-100, gray-800
└─ Info (Blue): blue-100, blue-700

Components:
├─ FilterBar
│  ├─ Background: bg-gray-50 dark:bg-gray-900
│  ├─ Border: border-gray-200 dark:border-gray-700
│  └─ Inputs: with focus ring-2 ring-cyan-600
│
├─ Pagination
│  ├─ Active Page: bg-cyan-600 text-white
│  ├─ Inactive Pages: bg-gray-200 dark:bg-gray-700
│  └─ Buttons: variant="outline"
│
└─ Table
   ├─ Header: font-semibold text-gray-700
   ├─ Rows: hover:bg-gray-50 dark:hover:bg-gray-900
   ├─ Status Badges:
   │  ├─ Active: bg-green-100 text-green-800
   │  └─ Inactive: bg-gray-100 text-gray-800
   └─ Role Badges: bg-blue-100 text-blue-700
```

---

This architecture ensures:
✓ Clean separation of concerns  
✓ Efficient data fetching  
✓ Responsive and accessible UI  
✓ Type-safe operations  
✓ Maintainable code structure
