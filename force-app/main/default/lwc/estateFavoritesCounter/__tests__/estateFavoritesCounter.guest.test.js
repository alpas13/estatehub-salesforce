import { createElement } from "@lwc/engine-dom";
import EstateFavoritesCounter from "c/estateFavoritesCounter";

jest.mock("@salesforce/user/isGuest", () => ({ default: true }), {
  virtual: true
});

jest.mock(
  "@salesforce/apex/FavoriteController.getCount",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

describe("c-estate-favorites-counter for a guest", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("renders nothing at all", () => {
    const element = createElement("c-estate-favorites-counter", {
      is: EstateFavoritesCounter
    });
    document.body.appendChild(element);

    expect(
      element.shadowRoot.querySelector('[data-testid="favorites-counter"]')
    ).toBeNull();
  });
});
