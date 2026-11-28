import Foundation

func getThumbnailURL(from urlString: String?) -> URL? {
    guard let urlString = urlString, !urlString.isEmpty else { return nil }
    guard let url = URL(string: urlString) else { return nil }
    guard var urlComponents = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return url }

    let path = urlComponents.path
    let pathExtension = (path as NSString).pathExtension
    let filename = (path as NSString).deletingPathExtension
    let thumbnailFilename = "\(filename)_t.\(pathExtension)"

    urlComponents.path = thumbnailFilename

    return urlComponents.url
}
