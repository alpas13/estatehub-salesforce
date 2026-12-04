import { createElement } from "@lwc/engine-dom";
import EstateHeader from "c/estateHeader";

describe("c-estate-header for an authenticated user", () => {
  beforeAll(() => {
    // jsdom does not implement the modal dialog API
    HTMLDialogElement.prototype.showModal = jest.fn();
    HTMLDialogElement.prototype.close = jest.fn();
  });

  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  function mount() {
    const element = createElement("c-estate-header", { is: EstateHeader });
    document.body.appendChild(element);
    return element;
  }

  it("renders the user menu instead of the login link", () => {
    const element = mount();
    expect(
      element.shadowRoot.querySelector("c-estate-user-menu")
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="header-login"]')
    ).toBeNull();
  });

  it("keeps the favorites counter in the header", () => {
    const element = mount();
    expect(
      element.shadowRoot.querySelector("c-estate-favorites-counter")
    ).not.toBeNull();
  });

  it("opens the menu drawer from the menu button", async () => {
    const element = mount();
    const button = element.shadowRoot.querySelector(
      '[data-testid="header-hamburger"]'
    );
    expect(button.getAttribute("aria-expanded")).toBe("false");

    button.click();
    await Promise.resolve();

    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(
      element.shadowRoot.querySelector(
        ".estate-header__drawer c-estate-navigation-menu"
      ).orientation
    ).toBe("vertical");
  });

  it("lists the portal pages and log out in the menu drawer", () => {
    const element = mount();

    const links = [
      ...element.shadowRoot.querySelectorAll(".estate-header__drawer-account a")
    ].map((a) => a.textContent.trim());
    expect(links).toEqual([
      "My portal",
      "My favorites",
      "My requests",
      "My offers",
      "Profile",
      "Log out"
    ]);
  });
});
