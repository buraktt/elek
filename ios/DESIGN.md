# DESIGN.md

## Design Principles for elek-ios Screens

This document outlines the design decisions and UI patterns used in the `QuestionScreen` and its subviews. Use these guidelines to ensure consistency and a modern, ultra-clean look across other screens in the app.

---

### 1. Layout & Structure
- **Modular Views:** Split complex screens into smaller, reusable SwiftUI views (e.g., header, choices, stats, buttons).
- **VStack & HStack:** Use vertical and horizontal stacks for clear, logical grouping of UI elements.
- **Spacing:** Generous use of spacing (`spacing: 16/24`) between sections for a clean, uncluttered feel.

### 2. Color & Backgrounds
- **Gradients:** Use linear gradients for backgrounds, buttons, and highlights to add depth and vibrancy.
- **Backgrounds:** Light backgrounds (`Color(.systemBackground)`, `.systemGray6`) for cards and containers.
- **Accent Colors:** Blue and purple gradients for primary actions and highlights; green for selection.

### 3. Typography
- **Font Design:** Use rounded system fonts for a friendly, modern look.
- **Font Weights:** Bold for headers, semibold for choices, subheadline/caption for stats and details.
- **Text Alignment:** Centered for headers, leading for lists.

### 4. Cards & Containers
- **Rounded Corners:** Use `.cornerRadius(12/16/20/24)` for all cards, buttons, and containers.
- **Shadows:** Subtle shadows (`.shadow(color: .gray.opacity(0.05-0.12), radius: 2-12)`) for elevation and separation.
- **Padding:** Consistent padding inside and around cards for touch comfort and visual clarity.

### 5. Buttons & Interactions
- **Large Touch Targets:** Buttons have extra vertical/horizontal padding for easy tapping.
- **Gradients on Buttons:** Use gradients for primary actions, gray for secondary/unfollow.
- **Visual Feedback:** Color changes and shadows for selected/active states.

### 6. Progress & Stats
- **Progress Bars:** Use `ProgressView` with custom tint and rounded backgrounds.
- **Stats:** Group stats (votes, skips, likes/dislikes, comments) in card-like containers with icons and numbers.

### 7. Navigation & Sheets
- **NavigationLink:** For moving between screens (e.g., voters, comments).
- **Sheet Presentation:** For modal screens (e.g., MyQuestionsScreen).
- **Navigation Bar Items:** Use icons with backgrounds and shadows for toolbar actions.

### 8. Error & Loading States
- **Error Messages:** Red text, headline font, card background, rounded corners, and shadow.
- **Loading:** Large, colored `ProgressView` with padding.

---

## Example: Applying to Other Screens
- Break up complex screens into logical subviews.
- Use gradients, rounded corners, and shadows for all major UI elements.
- Maintain generous spacing and padding.
- Use accent colors and typography as described above.
- Ensure all buttons and touch targets are large and visually distinct.

---

## Reusable Components
- HeaderView: For screen titles and categories.
- ListView: For choices, options, or items.
- StatsView: For displaying grouped stats.
- ActionButtonView: For primary/secondary actions.

---

By following these design decisions, you can ensure a consistent, beautiful, and user-friendly experience throughout the app.
