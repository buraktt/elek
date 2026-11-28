import Foundation

extension Formatter {
    static let iso8601withFractionalSeconds: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()
}

extension Date {
    var iso8601withFractionalSeconds: String {
        return Formatter.iso8601withFractionalSeconds.string(from: self)
    }
}

extension String {
    var iso8601withFractionalSeconds: Date? {
        return Formatter.iso8601withFractionalSeconds.date(from: self)
    }
}

extension Date {
    func timeAgoDisplay() -> String {
        let calendar = Calendar.current
        let locale = Locale(identifier: "tr_TR")

        if calendar.isDateInToday(self) {
            return "Bugün"
        } else if calendar.isDateInYesterday(self) {
            return "Dün"
        } else if calendar.isDate(self, equalTo: Date(), toGranularity: .weekOfYear) {
            let formatter = DateFormatter()
            formatter.locale = locale
            formatter.dateFormat = "EEEE"
            return formatter.string(from: self)
        } else {
            // For older dates return a full localized date with full month name (e.g., "12 Eylül 2025")
            let formatter = DateFormatter()
            formatter.locale = locale
            // Use .long to get the full month name in the localized output
            formatter.dateStyle = .long
            formatter.timeStyle = .none
            return formatter.string(from: self)
        }
    }

    func toHourAndMinute() -> String {
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm"
        return formatter.string(from: self)
    }
}
