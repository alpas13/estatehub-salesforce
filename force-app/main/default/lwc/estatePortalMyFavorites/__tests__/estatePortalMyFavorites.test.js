import { createElement } from "@lwc/engine-dom";
import EstatePortalMyFavorites from "c/estatePortalMyFavorites";
import getMyFavorites from "@salesforce/apex/FavoriteController.getMyFavorites";
import { refreshApex } from "@salesforce/apex";

jest.mock(
  "@salesforce/apex/FavoriteController.getMyFavorites",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

jest.mock("@salesforce/apex", () => ({ refreshApex: jest.fn() }), {
  virtual: true
});

const FAVORITES = [
  {
    id: "a01",
    slug: "berlin-loft",
    title: "Bright Berlin Loft",
    city: "Berlin"
  },
  {
    id: "a02",
    slug: "munich-flat",
    title: "Spacious Munich Flat",
    city: "Munich"
  }
];

function mount() {
  const element = createElement("c-estate-portal-my-favorites", {
    is: EstatePortalMyFavorites
  });
  document.body.appendChild(element);
  return element;
}

const cards = (el) => el.shadowRoot.querySelectorAll("c-estate-property-card");

describe("c-estate-portal-my-favorites", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("renders one row per favorite in the list variant", async () => {
    const element = mount();
    getMyFavorites.emit(FAVORITES);
    await Promise.resolve();

    expect(cards(element).length).toBe(2);
    expect(cards(element)[0].variant).toBe("list");
    expect(cards(element)[0].showFavorite).toBe(true);
    expect(cards(element)[0].favoriteState).toBe(true);
  });

  it("shows the empty state with a CTA when nothing is saved", async () => {
    const element = mount();
    getMyFavorites.emit([]);
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector('[data-testid="favorites-empty"]')
    ).not.toBeNull();
    expect(cards(element).length).toBe(0);
  });

  it("drops the row as soon as a card reports an un-favorite", async () => {
    const element = mount();
    getMyFavorites.emit(FAVORITES);
    await Promise.resolve();

    cards(element)[0].dispatchEvent(
      new CustomEvent("favoritetoggle", {
        detail: { propertyId: "a01", isFavorite: false },
        bubbles: true,
        composed: true
      })
    );
    await Promise.resolve();

    expect(cards(element).length).toBe(1);
    expect(cards(element)[0].property.id).toBe("a02");
  });

  it("keeps a removed row out when stale server data arrives later", async () => {
    const element = mount();
    getMyFavorites.emit(FAVORITES);
    await Promise.resolve();

    cards(element)[0].dispatchEvent(
      new CustomEvent("favoritetoggle", {
        detail: { propertyId: "a01", isFavorite: false },
        bubbles: true,
        composed: true
      })
    );
    // The revalidation read started before the delete and still contains the row
    getMyFavorites.emit(FAVORITES);
    await Promise.resolve();

    expect(cards(element).length).toBe(1);
    expect(cards(element)[0].property.id).toBe("a02");
  });

  it("keeps every row when a card reports a favorite", async () => {
    const element = mount();
    getMyFavorites.emit(FAVORITES);
    await Promise.resolve();

    cards(element)[0].dispatchEvent(
      new CustomEvent("favoritetoggle", {
        detail: { propertyId: "a01", isFavorite: true },
        bubbles: true,
        composed: true
      })
    );
    await Promise.resolve();

    expect(cards(element).length).toBe(2);
  });

  it("shows the error panel when the wire fails", async () => {
    const element = mount();
    getMyFavorites.error();
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector("c-estate-error-panel")
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="favorites-empty"]')
    ).toBeNull();
  });

  it("confirms the cached favorites with the server exactly once", async () => {
    mount();
    getMyFavorites.emit(0);
    await Promise.resolve();

    expect(refreshApex).toHaveBeenCalledTimes(0);

    getMyFavorites.emit([]);
    await Promise.resolve();

    expect(refreshApex).toHaveBeenCalledTimes(1);
  });
});
