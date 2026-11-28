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
        VStack {
            if categoryStore.isLoading {
                ProgressView()
                } else if let errorMessage = errorMessage ?? categoryStore.errorMessage {
                    Text(errorMessage)
                        .foregroundColor(.red)
                } else {
                    List {
                        ForEach(categoryStore.categories, id: \.id) { category in
                            Toggle(isOn: Binding(
                                get: { selectedCategories.contains(category.id) },
                                set: { isSelected in
                                    if isSelected {
                                        selectedCategories.insert(category.id)
                                    } else {
                                        selectedCategories.remove(category.id)
                                    }
                                }
                            )) {
                                Text(category.label)
                            }
                            .toggleStyle(SwitchToggleStyle())
                        }
                        
                        Section {
                            Button(action: {
                                submitSelection()
                            }) {
                                Text(isLoading ? LocalizedStrings.Common.submitting : LocalizedStrings.Common.submit)
                                    .font(.headline)
                                    .foregroundColor(.white)
                                    .padding()
                                    .frame(maxWidth: .infinity)
                                    .background(Color.blue)
                                    .cornerRadius(15)
                                    .shadow(radius: 5)
                            }
                            .padding(.horizontal)
                            .disabled(isLoading)
                            .listRowInsets(EdgeInsets())
                            .listRowBackground(Color.clear)
                        }
                    }
                }

            }
            .navigationTitle(LocalizedStrings.Common.categories)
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

    private func loadData() {
        // Categories are loaded by CategoryStore
        // Just set selected categories based on user preferences
        if let user = userStore.user, let categories = user.categories, !categories.isEmpty {
            self.selectedCategories = Set(categories)
        } else if let user = userStore.user, user.categories?.isEmpty ?? true, !categoryStore.categories.isEmpty {
            // If user has no categories selected, select all available categories
            self.selectedCategories = Set(categoryStore.categories.map { $0.id })
        }
    }

    private func submitSelection() {
        isLoading = true
        let selectedCategoryIds = Array(selectedCategories)

        ApiService.shared.updateCategories(categories: selectedCategoryIds, isOnboarding: isOnboarding) { result in
            isLoading = false
            switch result {
            case .success(let updatedCategories):
                if let user = userStore.user {
                    var updatedUser = user
                    updatedUser.categories = updatedCategories
                    userStore.user = updatedUser
                }
                // Refresh user state from server (routing uses server-provided `state`)
                Task {
                    await userStore.fetchUser()
                }
            case .failure(let error):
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
