import Foundation

struct Message: Codable, Identifiable, Equatable, Hashable {
    let id: String
    let chatId: String
    let senderId: String
    let content: String
    let createdAt: String
    
    // Make messages equatable by ID
    static func == (lhs: Message, rhs: Message) -> Bool {
        return lhs.id == rhs.id
    }
    
    // Implement hash(into:) for Hashable conformance
    func hash(into hasher: inout Hasher) {
        // Only hash by ID since that's what we use for equality
        hasher.combine(id)
    }
    
    // Helper method for date comparison
    func getCreationDate() -> Date {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        
        if let date = formatter.date(from: createdAt) {
            return date
        }
        
        // Try without fractional seconds if first attempt fails
        let simpleFormatter = ISO8601DateFormatter()
        return simpleFormatter.date(from: createdAt) ?? Date.distantPast
    }
}
