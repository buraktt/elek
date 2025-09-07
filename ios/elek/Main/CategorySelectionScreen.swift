import SwiftUI

struct CategorySelectionScreen: View {
    @EnvironmentObject var userStore: UserStore
    @State private var categories: [Category] = []
    @State private var selectedCategories = Set<String>()
    @State private var isCategoriesLoading = false
    @State private var errorMessage: String?
    @State private var isLoading = false

    var body: some View {
        VStack {
            if isCategoriesLoading {
                ProgressView()
                } else if let errorMessage = errorMessage {
                    Text(errorMessage)
                        .foregroundColor(.red)
                } else {
                    List {
                        ForEach(categories, id: \.id) { category in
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
                                Text(isLoading ? LocalizedStrings.CategorySelection.submitting : LocalizedStrings.CategorySelection.submit)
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
            .navigationTitle(LocalizedStrings.CategorySelection.categoriesTitle)
            .onAppear(perform: loadData)
            .onReceive(userStore.$user) { user in
                if let user = user, let categories = user.categories, !categories.isEmpty {
                    self.selectedCategories = Set(categories)
                } else if let user = user, user.categories?.isEmpty ?? true {
                    // If user has no categories selected, select all available categories
                    self.selectedCategories = Set(self.categories.map { $0.id })
                }
            }
    }

    private func loadData() {
        isCategoriesLoading = true
        ApiService.shared.listCategories { result in
            isCategoriesLoading = false
            switch result {
            case .success(let fetchedCategories):
                self.categories = fetchedCategories
                if let user = userStore.user, let categories = user.categories, !categories.isEmpty {
                    self.selectedCategories = Set(categories)
                } else {
                    // If user has no categories selected, select all available categories
                    self.selectedCategories = Set(fetchedCategories.map { $0.id })
                }
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func submitSelection() {
        isLoading = true
        let selectedCategoryIds = Array(selectedCategories)

        ApiService.shared.updateCategories(categories: selectedCategoryIds) { result in
            isLoading = false
            switch result {
            case .success(let updatedCategories):
                if let user = userStore.user {
                    var updatedUser = user
                    updatedUser.categories = updatedCategories
                    userStore.user = updatedUser
                }
                // Fetch the updated user to get setupCompleted
                userStore.fetchUser()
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
