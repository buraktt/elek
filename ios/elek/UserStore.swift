import Foundation

class UserStore: ObservableObject {
    static let shared = UserStore()

    @Published var user: User?
    @Published var registrationCompleted = false

    private let profileCache = NSCache<NSString, Profile>()

    func fetchUser() {
        ApiService.shared.fetchUser { [weak self] result in
            DispatchQueue.main.async {
                switch result {
                case .success(let user):
                    self?.user = user
                case .failure(let error):
                    print("Error fetching user: \(error)")
                }
            }
        }
    }

    func saveProfile(_ profile: Profile) {
        profileCache.setObject(profile as Profile, forKey: profile.id as NSString)
    }

    func getProfile(userId: String) -> Profile? {
        return profileCache.object(forKey: userId as NSString)
    }
}

extension NSCache {
    @objc func objectForKey(_ key: KeyType) -> ObjectType? {
        return object(forKey: key)
    }

    @objc func setObject(_ obj: ObjectType, forKey key: KeyType) {
        setObject(obj, forKey: key)
    }
}
