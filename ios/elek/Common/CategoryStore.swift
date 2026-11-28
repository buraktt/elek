import Foundation

class CategoryStore: ObservableObject {
    static let shared = CategoryStore()

    @Published var categories: [Category] = []
    @Published var isLoading = false
    @Published var errorMessage: String?

    private init() {
        loadCategories()
    }

    func loadCategories() {
        guard !isLoading else { return }
        isLoading = true
        errorMessage = nil

        ApiService.shared.listCategories { [weak self] result in
            DispatchQueue.main.async {
                self?.isLoading = false
                switch result {
                case .success(let fetchedCategories):
                    self?.categories = fetchedCategories
                case .failure(let error):
                    self?.errorMessage = error.localizedDescription
                }
            }
        }
    }

    func getCategoryLabel(for id: String) -> String {
        return categories.first { $0.id == id }?.label ?? id
    }

    func getCategory(for id: String) -> Category? {
        return categories.first { $0.id == id }
    }
}
