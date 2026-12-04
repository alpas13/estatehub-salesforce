import { createElement } from "@lwc/engine-dom";
import EstateHeader from "c/estateHeader";

jest.mock("@salesforce/user/isGuest", () => ({ default: true }), {
  virtual: true
});

function mount() {
  const element = createElement("c-estate-header", { is: EstateHeader });
  document.body.appendChild(element);
  return element;
}

describe("c-estate-header for a guest", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("renders the login link instead of the user menu", () => {
    const el = mount();

    const login = el.shadowRoot.querySelector('[data-testid="header-login"]');
    expect(login).not.toBeNull();
    expect(login.getAttribute("href")).toMatch(/\/login$/);
    expect(el.shadowRoot.querySelector("c-estate-user-menu")).toBeNull();
  });

  it("does not mount the favorites counter for a guest", () => {
    const el = mount();

    // The wire inside the counter fires even when its own template renders nothing,
    // and a guest has no access to FavoriteController.
    expect(
      el.shadowRoot.querySelector("c-estate-favorites-counter")
    ).toBeNull();
  });

  it("offers the login link inside the menu drawer", () => {
    const el = mount();
    expect(
      el.shadowRoot.querySelector(
        '.estate-header__drawer [data-testid="drawer-login"]'
      )
    ).not.toBeNull();
  });

  it("has no account section in the menu drawer", () => {
    const element = mount();
    expect(
      element.shadowRoot.querySelector(".estate-header__drawer-account")
    ).toBeNull();
  });

  it("offers registration next to the login link", () => {
    const el = mount();
    const register = el.shadowRoot.querySelector(
      '[data-testid="header-register"]'
    );
    expect(register).not.toBeNull();
    expect(register.getAttribute("href")).toMatch(/\/SelfRegister$/);
  });

  it("offers registration inside the menu drawer", () => {
    const el = mount();
    const register = el.shadowRoot.querySelector(
      '.estate-header__drawer [data-testid="drawer-register"]'
    );
    expect(register).not.toBeNull();
    expect(register.getAttribute("href")).toMatch(/\/SelfRegister$/);
  });
});
