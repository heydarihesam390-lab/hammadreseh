import XCTest

final class Hammadreseh_iOSUITests: XCTestCase {
    @MainActor
    func testDemoOpensAndShowsAllTabs() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments.append("--skip-school-session")
        app.launch()
        let demo = app.buttons["open-demo"]
        XCTAssertTrue(demo.waitForExistence(timeout: 5))
        demo.tap()
        XCTAssertTrue(app.staticTexts["حالت نمونه"].waitForExistence(timeout: 5))
        for name in ["خانه", "برنامه", "تکالیف", "حساب کاربری"] {
            XCTAssertTrue(app.tabBars.buttons[name].exists, name)
        }
        app.tabBars.buttons["برنامه"].tap()
        XCTAssertTrue(app.navigationBars["برنامهٔ هفتگی"].waitForExistence(timeout: 5))
    }
}
