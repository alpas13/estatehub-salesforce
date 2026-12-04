import { createElement } from "@lwc/engine-dom";
import EstateNavigationMenu from "c/estateNavigationMenu";
import getNavigationItems from "@salesforce/apex/NavigationMenuItemsController.getNavigationItems";
import { CurrentPageReference } from "lightning/navigation";

jest.mock("@salesforce/user/isGuest", () => ({ default: true }), {
  virtual: true
});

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
    label: "My Portal",
    target: "/portal",
    type: "InternalLink",
    accessRestriction: "LoginRequired"
  }
];

describe("c-estate-navigation-menu for a guest", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("hides login-only items", async () => {
    const element = createElement("c-estate-navigation-menu", {
      is: EstateNavigationMenu
    });
    document.body.appendChild(element);
    getNavigationItems.emit(ITEMS);
    CurrentPageReference.emit({ type: "comm__namedPage" });
    await Promise.resolve();

    const labels = [
      ...element.shadowRoot.querySelectorAll('[data-testid="nav-item"]')
    ].map((a) => a.textContent.trim());
    expect(labels).toEqual(["Home"]);
  });
});
