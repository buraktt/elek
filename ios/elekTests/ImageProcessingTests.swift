@testable import elek
import XCTest

class ImageProcessingTests: XCTestCase {
    func testImageProcessing() throws {
        let accountScreen = AccountScreen(isLoggedIn: .constant(true))

        // Test case 1: Image resolution is too low
        let lowResImage = try XCTUnwrap(UIImage(color: .red, size: CGSize(width: 500, height: 500)))
        let expectation1 = XCTestExpectation(description: "Low resolution image processing")
        accountScreen.processImage(lowResImage) { imageData in
            XCTAssertNil(imageData, "Image data should be nil for low resolution images")
            expectation1.fulfill()
        }
        wait(for: [expectation1], timeout: 1.0)

        // Test case 2: Image resolution is too high
        let highResImage = try XCTUnwrap(UIImage(color: .blue, size: CGSize(width: 3000, height: 3000)))
        let expectation2 = XCTestExpectation(description: "High resolution image processing")
        accountScreen.processImage(highResImage) { imageData in
            XCTAssertNotNil(imageData, "Image data should not be nil for high resolution images")
            if let imageData = imageData, let image = UIImage(data: imageData) {
                XCTAssertTrue(image.size.width == 2500 || image.size.height == 2500, "Image should be resized")
            }
            expectation2.fulfill()
        }
        wait(for: [expectation2], timeout: 5.0)

        // Test case 3: Valid image resolution
        let validResImage = try XCTUnwrap(UIImage(color: .green, size: CGSize(width: 1500, height: 1500)))
        let expectation3 = XCTestExpectation(description: "Valid resolution image processing")
        accountScreen.processImage(validResImage) { imageData in
            XCTAssertNotNil(imageData, "Image data should not be nil for valid resolution images")
            expectation3.fulfill()
        }
        wait(for: [expectation3], timeout: 1.0)
    }
}

extension UIImage {
    convenience init?(color: UIColor, size: CGSize) {
        UIGraphicsBeginImageContextWithOptions(size, false, 1)
        color.setFill()
        UIRectFill(CGRect(origin: .zero, size: size))
        let image = UIGraphicsGetImageFromCurrentImageContext()
        UIGraphicsEndImageContext()
        guard let cgImage = image?.cgImage else { return nil }
        self.init(cgImage: cgImage)
    }
}
