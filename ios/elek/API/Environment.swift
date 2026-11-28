import Foundation

public enum AppEnvironment {
    public static func variable(named: String) -> String? {
        let processInfo = ProcessInfo.processInfo
        guard let envFileUrl = Bundle.main.url(forResource: ".env", withExtension: nil),
              let envFileContent = try? String(contentsOf: envFileUrl, encoding: .utf8)
        else {
            return processInfo.environment[named]
        }

        let lines = envFileContent.components(separatedBy: .newlines)
        for line in lines {
            let parts = line.components(separatedBy: "=")
            if parts.count == 2, parts[0] == named {
                return parts[1]
            }
        }

        return processInfo.environment[named]
    }
}
