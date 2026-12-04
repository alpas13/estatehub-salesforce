import { createElement } from "@lwc/engine-dom";
import EstatePropertyDetail from "c/estatePropertyDetail";
import getMyContactId from "@salesforce/apex/PortalController.getMyContactId";
import getMyFavoriteIds from "@salesforce/apex/FavoriteController.getMyFavoriteIds";

jest.mock("@salesforce/user/isGuest", () => ({ default: true }), {
  virtual: true
});

jest.mock(
  "@salesforce/apex/PropertyController.getBySlug",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

jest.mock(
  "@salesforce/apex/PropertyImageController.getImages",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

jest.mock(
  "@salesforce/apex/PortalController.getMyContactId",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

jest.mock(
  "@salesforce/apex/FavoriteController.getMyFavoriteIds",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

describe("c-estate-property-detail (guest)", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("does not ask the server for a contact", () => {
    const element = createElement("c-estate-property-detail", {
      is: EstatePropertyDetail
    });
    element.slug = "loft";
    document.body.appendChild(element);

    // Guests cannot reach the portal controller; calling it only produced a 400.
    expect(getMyContactId).not.toHaveBeenCalled();
  });

  it("neither shows nor loads favorites for a guest", () => {
    const element = createElement("c-estate-property-detail", {
      is: EstatePropertyDetail
    });
    element.slug = "loft";
    document.body.appendChild(element);

    expect(getMyFavoriteIds).not.toHaveBeenCalled();
    expect(
      element.shadowRoot.querySelector("c-estate-favorite-button")
    ).toBeNull();
  });
});
