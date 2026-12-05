import SwiftUI

struct CategorySelectionScreen: View {
    @EnvironmentObject var userStore: UserStore
    @EnvironmentObject var categoryStore: CategoryStore
    // When true the screen is shown as part of onboarding flow
    var isOnboarding: Bool = false
    @State private var selectedCategories = Set<String>()
    @State private var errorMessage: String?
    @State private var isLoading = false

    var body: some View {
        ScrollView {
            VStack(spacing: ElekSpacing.sm) {
                ElekScreenHeader(title: LocalizedStrings.Common.categories, accent: ElekColor.pink)
                    .padding(.bottom, ElekSpacing.sm)

                if categoryStore.isLoading {
                    ProgressView()
                        .progressViewStyle(CircularProgressViewStyle(tint: ElekColor.pinkDeep))
                        .scaleEffect(1.5)
                        .padding(.top, ElekSpacing.xxl)
                        .frame(maxWidth: .infinity)
                } else if let errorMessage = errorMessage ?? categoryStore.errorMessage {
                    Text(errorMessage)
                        .font(.elekBody)
                        .foregroundColor(ElekColor.error)
                        .multilineTextAlignment(.center)
                        .frame(maxWidth: .infinity)
                        .padding(.top, ElekSpacing.xxl)
                } else {
                    ForEach(Array(categoryStore.categories.enumerated()), id: \.element.id) { entry in
                        categoryChoice(
                            entry.element,
                            selected: selectedCategories.contains(entry.element.id),
                            accent: entry.offset % 2 == 0 ? ElekColor.pink : ElekColor.blue
                        )
                    }

                    RaisedButton(
                        title: isLoading ? LocalizedStrings.Common.submitting : LocalizedStrings.Common.submit,
                        backgroundColor: ElekColor.pink
                    ) {
                        submitSelection()
                    }
                    .disabled(isLoading)
                    .opacity(isLoading ? 0.6 : 1)
                    .padding(.top, ElekSpacing.lg)
                }
            }
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.bottom, ElekSpacing.xl)
        }
        .elekCanvas()
        // Pushed / onboarding screen: the header owns the title; the bar keeps the back arrow.
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            loadData()
            if categoryStore.categories.isEmpty {
                categoryStore.loadCategories()
            }
        }
        .onReceive(userStore.$user) { user in
            if let user = user, let categories = user.categories, !categories.isEmpty {
                self.selectedCategories = Set(categories)
            } else if let user = user, user.categories?.isEmpty ?? true {
                // If user has no categories selected, select all available categories
                self.selectedCategories = Set(self.categoryStore.categories.map { $0.id })
            }
        }
        .onReceive(categoryStore.$categories) { categories in
            if !categories.isEmpty && self.selectedCategories.isEmpty {
                if let user = userStore.user, let userCategories = user.categories, !userCategories.isEmpty {
                    self.selectedCategories = Set(userCategories)
                } else {
                    // If user has no categories selected, select all available categories
                    self.selectedCategories = Set(categories.map { $0.id })
                }
            }
        }
    }

    /// One category as a pastel chip row: a pink fill with ink text while selected, otherwise the
    /// plain surface with a hairline border and the alternating pink / blue accent of the list.
    private func categoryChoice(_ category: Category, selected: Bool, accent: Color) -> some View {
        Button(action: {
            if selected {
                selectedCategories.remove(category.id)
            } else {
                selectedCategories.insert(category.id)
            }
        }) {
            HStack(spacing: ElekSpacing.md) {
                PastelIconBadge(
                    systemImage: "square.grid.2x2.fill",
                    tone: selected ? ElekColor.pinkSoft : accent
                )
                Text(category.label)
                    .font(.elekRowTitle)
                    .foregroundColor(ElekColor.ink)
                    .multilineTextAlignment(.leading)
                Spacer(minLength: ElekSpacing.sm)
                selectionMark(selected: selected, accent: accent)
            }
            .padding(.horizontal, ElekSpacing.lg)
            .padding(.vertical, ElekSpacing.md)
            .background(
                RoundedRectangle(cornerRadius: ElekRadius.card)
                    .fill(selected ? ElekColor.pinkMist : ElekColor.surface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: ElekRadius.card)
                    .stroke(selected ? ElekColor.pink : ElekColor.hairline, lineWidth: 1)
            )
        }
        .buttonStyle(PlainButtonStyle())
    }

    /// Filled ink check on the pink selection, an accent outline while the category is unselected.
    private func selectionMark(selected: Bool, accent: Color) -> some View {
        ZStack {
            Circle()
                .fill(selected ? ElekColor.pink : Color.clear)
            Circle()
                .stroke(selected ? ElekColor.pink : accent, lineWidth: 1.5)
            if selected {
                Image(systemName: "checkmark")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundColor(ElekColor.ink)
            }
        }
        .frame(width: 24, height: 24)
    }

    private func loadData() {
        // Categories are loaded by CategoryStore
        // Just set selected categories based on user preferences
        if let user = userStore.user, let categories = user.categories, !categories.isEmpty {
            selectedCategories = Set(categories)
        } else if let user = userStore.user, user.categories?.isEmpty ?? true, !categoryStore.categories.isEmpty {
            // If user has no categories selected, select all available categories
            selectedCategories = Set(categoryStore.categories.map { $0.id })
        }
    }

    private func submitSelection() {
        isLoading = true
        let selectedCategoryIds = Array(selectedCategories)

        ApiService.shared.updateCategories(categories: selectedCategoryIds, isOnboarding: isOnboarding) { result in
            isLoading = false
            switch result {
            case let .success(updatedCategories):
                if let user = userStore.user {
                    var updatedUser = user
                    updatedUser.categories = updatedCategories
                    userStore.user = updatedUser
                }
                // Refresh user state from server (routing uses server-provided `state`)
                Task {
                    await userStore.fetchUser()
                }
            case let .failure(error):
                self.errorMessage = error.localizedDescription
            }
        }
    }
}

struct CategorySelectionScreen_Previews: PreviewProvider {
    static var previews: some View {
        CategorySelectionScreen()
            .environmentObject(UserStore())
    }
}
