import { createElement } from "@lwc/engine-dom";
import FeaturedProperties from "c/estateFeaturedProperties";
import getFeatured from "@salesforce/apex/PropertyController.getFeatured";
import getMyFavoriteIds from "@salesforce/apex/FavoriteController.getMyFavoriteIds";

jest.mock("@salesforce/user/isGuest", () => ({ default: true }), {
  virtual: true
});
jest.mock(
  "@salesforce/apex/PropertyController.getFeatured",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);
jest.mock(
  "@salesforce/apex/FavoriteController.getMyFavoriteIds",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

describe("c-estate-featured-properties (guest)", () => {
  it("does not load favorites and hides favorite controls", async () => {
    const element = createElement("c-estate-featured-properties", {
      is: FeaturedProperties
    });
    document.body.appendChild(element);
    getFeatured.emit([{ id: "1", slug: "a", title: "A", price: 1 }]);
    await Promise.resolve();

    const card = element.shadowRoot.querySelector("c-estate-property-card");
    expect(card.showFavorite).toBe(false);
    expect(getMyFavoriteIds).not.toHaveBeenCalled();
  });
});
