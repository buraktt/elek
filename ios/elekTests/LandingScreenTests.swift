@testable import elek
import XCTest

class MockURLSessionDataTask: URLSessionDataTask {
    override func resume() {}
}

class MockNetworkSession: NetworkSession {
    var data: Data?
    var response: URLResponse?
    var error: Error?

    func dataTask(with _: URLRequest, completionHandler: @escaping (Data?, URLResponse?, Error?) -> Void) -> URLSessionDataTask {
        completionHandler(data, response, error)
        return MockURLSessionDataTask()
    }
}

class LoginScreenTests: XCTestCase {
    var sut: LoginScreen!
    var mockSession: MockNetworkSession!

    override func setUpWithError() throws {
        mockSession = MockNetworkSession()
        sut = LoginScreen(onLoginSuccess: {}, networkSession: mockSession)
    }

    override func tearDownWithError() throws {
        sut = nil
        mockSession = nil
    }

    func testEmailEmpty_ShowsErrorMessage() {
        // Given
        sut.email = ""

        // When
        sut.validateAndRegister()

        // Then
        XCTAssertEqual(sut.errorMessage, "Email cannot be empty.")
        XCTAssertFalse(sut.showPasswordModal)
    }

    func testRegistrationSuccess_ShowsPasswordModal() throws {
        // Given
        sut.email = "test@example.com"
        mockSession.response = try HTTPURLResponse(
            url: XCTUnwrap(URL(string: "http://localhost/user/register")),
            statusCode: 200,
            httpVersion: nil,
            headerFields: nil
        )

        let expectation = XCTestExpectation(description: "Show login modal")

        // When
        sut.validateAndRegister()

        // Then
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) {
            XCTAssertTrue(self.sut.showPasswordModal)
            XCTAssertNil(self.sut.errorMessage)
            expectation.fulfill()
        }

        wait(for: [expectation], timeout: 1.0)
    }

    func testRegistrationFailure_ShowsErrorMessage() throws {
        // Given
        sut.email = "test@example.com"
        let errorData = "{\"error\":\"Invalid email\"}".data(using: .utf8)
        mockSession.data = errorData
        mockSession.response = try HTTPURLResponse(
            url: XCTUnwrap(URL(string: "http://localhost/user/register")),
            statusCode: 400,
            httpVersion: nil,
            headerFields: nil
        )

        let expectation = XCTestExpectation(description: "Show error message")

        // When
        sut.validateAndRegister()

        // Then
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) {
            XCTAssertFalse(self.sut.showPasswordModal)
            XCTAssertEqual(self.sut.errorMessage, "{\"error\":\"Invalid email\"}")
            expectation.fulfill()
        }

        wait(for: [expectation], timeout: 1.0)
    }
}
