# TanStack Start with shadcn/ui - Project Setup

This is a full-stack web application starter built with TanStack Start and shadcn/ui components.

## Project Overview

- **Framework**: TanStack Start (React, TypeScript)
- **Styling**: Tailwind CSS with shadcn/ui components
- **Routing**: TanStack Router with file-based routing
- **Build Tool**: Vite
- **Testing**: Vitest
- **Server**: Nitro

## Key Features

- ✅ Server Functions with TanStack Start
- ✅ Full-stack TypeScript support
- ✅ Tailwind CSS pre-configured
- ✅ shadcn/ui component library (Button, Card, Input)
- ✅ SSR-ready with streaming support
- ✅ File-based routing

## Getting Started

### Install Dependencies

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

The app will open at `http://localhost:3000`

### Build for Production

```bash
npm run build
```

### Run Tests

```bash
npm run test
```

## Project Structure

```
src/
├── components/
│   ├── ui/              # shadcn/ui components
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── error-card.tsx  # Reusable error display component
│   │   ├── input.tsx
│   │   ├── pagination.tsx
│   │   └── success-card.tsx  # Reusable success display component
│   └── Header.tsx
├── routes/              # TanStack Router file-based routes
│   ├── __root.tsx       # Root layout
│   ├── index.tsx        # Home page
│   ├── users.tsx        # Users management
│   ├── user.$userId.tsx # User details/edit
│   ├── categories.tsx   # Categories management
│   ├── category-create.tsx # Create category
│   ├── category.$categoryId.tsx # Category details/edit
│   ├── questions.tsx    # Questions management
│   ├── question.$questionId.tsx # Question details/edit
│   ├── device-tokens.tsx # Device tokens management
│   ├── device-token.$deviceTokenId.tsx # Device token details/edit
│   └── login.tsx        # Authentication
├── lib/
│   └── utils.ts         # Utility functions (cn for className merging)
├── styles.css           # Tailwind CSS configuration
└── router.tsx           # Router configuration
```

## Adding New Components

To add a new shadcn/ui component or create a custom component:

1. Create a new file in `src/components/ui/` for shadcn/ui components
2. Use the `cn()` utility from `@/lib/utils` to merge Tailwind classes
3. Import and use in your routes

### Error Display Component

When displaying errors in your application:

- **Use the `ErrorCard` component** from `@/components/ui/error-card` for consistent error styling
- Pass the error message as the `error` prop: `<ErrorCard error={errorMessage} />`
- The component automatically includes the AlertCircle icon and proper red styling for both light and dark themes
- Only render the component when there's an error: `{error && <ErrorCard error={error} />}`

### Success Display Component

When displaying success messages in your application:

- **Use the `SuccessCard` component** from `@/components/ui/success-card` for consistent success styling
- Pass the success message as the `success` prop: `<SuccessCard success={successMessage} />`
- The component automatically includes the CheckCircle icon and proper green styling for both light and dark themes
- Only render the component when there's a success: `{success && <SuccessCard success={success} />}`

### Filter Bar Component

When adding filtering functionality to list pages:

- **Use the shared `FilterBar` component** from `@/components/ui/filter-bar` for consistent filtering UI
- The FilterBar supports multiple filter types:
  - **Search**: `search` and `onSearchChange` props for text search
  - **Status**: `isActive` and `onIsActiveChange` for active/inactive filtering (users)
  - **Role**: `role`, `onRoleChange`, and `availableRoles` for role filtering (users)
  - **Category**: `category`, `onCategoryChange`, and `availableCategories` for category filtering
  - **Platform**: `platform`, `onPlatformChange`, and `availablePlatforms` for platform filtering (device tokens)
- Customize the search placeholder with `searchPlaceholder` prop
- Always include `onClearFilters` to reset all filters
- Example usage:
  ```tsx
  <FilterBar
    search={searchInput}
    onSearchChange={handleSearchInputChange}
    platform={platform}
    onPlatformChange={handlePlatformChange}
    availablePlatforms={availablePlatforms}
    searchPlaceholder="Search by device or token..."
    onClearFilters={handleClearFilters}
  />
  ```

### Button Component

When adding buttons in your application:

- **Use the `Button` component** from `@/components/ui/button` for consistent button styling
- The Button component supports different sizes, variants, and colors
- Example usage:
  ```tsx
  <Button onClick={handleSave} variant="solid" colorScheme="cyan">
    Save Changes
  </Button>
  <Button onClick={handleCancel} variant="outline">
    Cancel
  </Button>
  ```

## Adding New Sections

When creating a new section (like Users, Questions, Categories):

1. **Create the routes and API functions** as needed
2. **Always add to sidebar navigation** in `src/components/Header.tsx`:
   - Import an appropriate icon from `lucide-react`
   - Add a new `Link` component in the sidebar navigation
   - Place it in logical order (e.g., Users → Categories → Questions → Device Tokens)
   - Use the same styling pattern as existing links
3. **Update documentation** to reflect the new section

## Form Creation Guidelines

When creating edit forms (like User, Category, Question edit pages):

1. **Always put timestamps at the top** of the form (Created At, Updated At)
2. **Use checkboxes for boolean fields** instead of select dropdowns
3. **Structure forms consistently**:
   - Timestamps section (read-only)
   - Read-only statistics section (if applicable)
   - Editable fields section
   - Success/error messages (positioned above form actions)
   - Form actions (Save, Cancel buttons)
4. **Use consistent form actions styling**:
   - Wrap form content in `<form onSubmit={handleSubmit}>` element
   - Use `handleSubmit` function that accepts `React.FormEvent` and calls `e.preventDefault()`
   - Form actions section with `border-t border-gray-200 dark:border-gray-700 pt-6 flex gap-3`
   - Save button: `type="submit"`, `bg-cyan-600 hover:bg-cyan-700 text-white`, with loading state
   - Cancel button: `type="button"`, `variant="outline"`, navigates back to list page
5. **Use consistent styling**:
   - Header with back button and title separated
   - Success/error messages with appropriate background colors
   - Form sections with proper spacing and borders
6. **Follow the established patterns** from existing edit forms

## API Authorization

All API endpoints must be protected with authentication. When creating new API routes in `src/routes/api/`:

1. **Always require authentication** for all endpoints (GET, POST, PUT, DELETE)
2. **Always use the `withAuth` middleware** from `@/server/requireAuthMiddleware`:
   - Import: `import { withAuth } from "@/server/requireAuthMiddleware";`
   - Wrap ALL handlers: `METHOD: withAuth(async ({ request, authUser, params }) => { ... })`
   - The `authUser` object will be available in the handler arguments
3. **Return 401 Unauthorized** if authentication fails (handled automatically by `withAuth`)
4. **Existing patterns**:
   - For simple GET endpoints: `GET: withAuth(async () => { ... })`
   - For endpoints needing user info: `GET: withAuth(async ({ authUser }) => { ... })`
   - For POST/PUT with request body: `POST: withAuth(async ({ request, authUser }) => { ... })`
   - For endpoints with URL params: `GET: withAuth(async ({ params, authUser }) => { ... })`

## Coding Standards

- **ID Variables**: Always assume `_id` variables are strings unless otherwise stated. Do not use `ObjectId` by default.

## Dependencies

### Core

- `react` - UI library
- `@tanstack/react-start` - Full-stack framework
- `@tanstack/react-router` - Routing
- `tailwindcss` - Styling

### UI Components

- `class-variance-authority` - Component variant management
- `clsx` - Conditional classname utility
- `tailwind-merge` - Tailwind class merging
- `@radix-ui/react-slot` - Slot pattern for components

### Development

- `typescript` - Type safety
- `vite` - Build tool
- `vitest` - Testing framework

## Next Steps

1. Explore the home page at `/src/routes/index.tsx` to see shadcn/ui components in action
2. Add new routes by creating files in `/src/routes`
3. Create more UI components by copying existing ones from `/src/components/ui/`
4. Deploy to your preferred platform (Vercel, Netlify, etc.)

## Resources

- [TanStack Start Documentation](https://tanstack.com/start)
- [shadcn/ui Documentation](https://ui.shadcn.com/)
- [Tailwind CSS Documentation](https://tailwindcss.com/)
- [TanStack Router Documentation](https://tanstack.com/router)

## Configuration Files

- `vite.config.ts` - Vite configuration
- `tsconfig.json` - TypeScript configuration
- `tailwind.config.js` - Tailwind CSS configuration (auto-generated)
- `package.json` - Project dependencies and scripts
