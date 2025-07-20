import SwiftUI

struct CategorySelectionScreen: View {
    @EnvironmentObject var userStore: UserStore
    @State private var categories: [Category] = []
    @State private var selectedCategories = Set<String>()
    @State private var isLoading = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationView {
            VStack {
                if isLoading {
                    ProgressView()
                } else if let errorMessage = errorMessage {
                    Text(errorMessage)
                        .foregroundColor(.red)
                } else {
                    List(categories, id: \.id) { category in
                        Button(action: {
                            toggleCategorySelection(category)
                        }) {
                            HStack {
                                Text(category.label)
                                Spacer()
                                if selectedCategories.contains(category.id) {
                                    Image(systemName: "checkmark")
                                }
                            }
                        }
                    }
                }

                Button(action: {
                    submitSelection()
                }) {
                    Text("Submit")
                        .font(.headline)
                        .foregroundColor(.white)
                        .padding()
                        .frame(maxWidth: .infinity)
                        .background(Color.blue)
                        .cornerRadius(10)
                }
                .padding()
            }
            .navigationTitle("Categories")
            .onAppear(perform: loadData)
            .onReceive(userStore.$user) { user in
                if let user = user, let categories = user.categories {
                    self.selectedCategories = Set(categories.filter { $0.isActive }.map { $0.id })
                }
            }
        }
    }

    private func loadData() {
        isLoading = true
        ApiService.shared.listCategories { result in
            isLoading = false
            switch result {
            case .success(let fetchedCategories):
                self.categories = fetchedCategories
                if let user = userStore.user, let categories = user.categories {
                    self.selectedCategories = Set(categories.filter { $0.isActive }.map { $0.id })
                }
            case .failure(let error):
                self.errorMessage = error.localizedDescription
            }
        }
    }

    private func toggleCategorySelection(_ category: Category) {
        if selectedCategories.contains(category.id) {
            selectedCategories.remove(category.id)
        } else {
            selectedCategories.insert(category.id)
        }
    }

    private func submitSelection() {
        let userCategories = categories.map { category in
            UserCategory(id: category.id, isActive: selectedCategories.contains(category.id))
        }

        ApiService.shared.updateCategories(categories: userCategories) { result in
            switch result {
            case .success(let updatedCategories):
                if var user = userStore.user {
                    var updatedUser = user
                    updatedUser.categories = updatedCategories
                    userStore.user = updatedUser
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
