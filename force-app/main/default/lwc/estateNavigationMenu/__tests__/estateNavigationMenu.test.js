import { createElement } from "@lwc/engine-dom";
import EstateNavigationMenu from "c/estateNavigationMenu";
import getNavigationItems from "@salesforce/apex/NavigationMenuItemsController.getNavigationItems";
import { CurrentPageReference } from "lightning/navigation";

// Replace the Apex wire with a controllable test adapter
jest.mock(
  "@salesforce/apex/NavigationMenuItemsController.getNavigationItems",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

const ITEMS = [
  { label: "Home", target: "/", type: "InternalLink", accessRestriction: null },
  {
    label: "Properties",
    target: "/properties",
    type: "InternalLink",
    accessRestriction: null
  },
  {
    label: "My Portal",
    target: "/portal",
    type: "InternalLink",
    accessRestriction: "LoginRequired"
  }
];

function mount() {
  const element = createElement("c-estate-navigation-menu", {
    is: EstateNavigationMenu
  });
  document.body.appendChild(element);
  return element;
}

describe("c-estate-navigation-menu", () => {
  afterEach(() => {
    // The jsdom instance is shared across test cases in a single file so reset the DOM

    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("marks the item matching the current route as active", async () => {
    window.history.pushState({}, "", "/estatehub/properties");

    const element = mount();
    getNavigationItems.emit(ITEMS);
    CurrentPageReference.emit({ type: "comm__namedPage" });
    await Promise.resolve();

    const [home, properties] = element.shadowRoot.querySelectorAll(
      '[data-testid="nav-item"]'
    );

    expect(properties.getAttribute("aria-current")).toBe("page");
    expect(properties.classList.contains("estate-nav__link_active")).toBe(true);

    expect(home.getAttribute("aria-current")).toBeNull();
    expect(home.classList.contains("estate-nav__link_active")).toBe(false);
  });

  it("treats a trailing slash as the same route", async () => {
    window.history.pushState({}, "", "/estatehub/properties/");

    const element = mount();
    getNavigationItems.emit(ITEMS);
    CurrentPageReference.emit({ type: "comm__namedPage" });
    await Promise.resolve();

    const properties = element.shadowRoot.querySelectorAll(
      '[data-testid="nav-item"]'
    )[1];
    expect(properties.getAttribute("aria-current")).toBe("page");
  });

  it("re-evaluates the active item on client-side navigation", async () => {
    window.history.pushState({}, "", "/estatehub");

    const element = mount();
    getNavigationItems.emit(ITEMS);
    CurrentPageReference.emit({ type: "comm__namedPage" });
    await Promise.resolve();

    let [home, properties] = element.shadowRoot.querySelectorAll(
      '[data-testid="nav-item"]'
    );
    expect(home.getAttribute("aria-current")).toBe("page");
    expect(properties.getAttribute("aria-current")).toBeNull();

    window.history.pushState({}, "", "/estatehub/properties");
    CurrentPageReference.emit({ type: "comm__namedPage" });
    await Promise.resolve();

    [home, properties] = element.shadowRoot.querySelectorAll(
      '[data-testid="nav-item"]'
    );
    expect(home.getAttribute("aria-current")).toBeNull();
    expect(properties.getAttribute("aria-current")).toBe("page");
  });

  it("has no active item before the page reference resolves", async () => {
    window.history.pushState({}, "", "/estatehub/some/other/route");

    const element = mount();
    getNavigationItems.emit(ITEMS);
    await Promise.resolve();

    const links = element.shadowRoot.querySelectorAll(
      '[data-testid="nav-item"]'
    );
    links.forEach((link) => {
      expect(link.getAttribute("aria-current")).toBeNull();
    });
  });

  it("shows login-only items to an authenticated user", async () => {
    const element = mount();
    getNavigationItems.emit(ITEMS);
    CurrentPageReference.emit({ type: "comm__namedPage" });
    await Promise.resolve();

    const labels = [
      ...element.shadowRoot.querySelectorAll('[data-testid="nav-item"]')
    ].map((a) => a.textContent.trim());
    expect(labels).toEqual(["Home", "Properties", "My Portal"]);
  });

  it("stacks the items when the orientation is vertical", async () => {
    const element = mount();
    element.orientation = "vertical";
    await Promise.resolve();

    const list = element.shadowRoot.querySelector("ul");
    expect(list.classList.contains("estate-nav--vertical")).toBe(true);
  });
});
