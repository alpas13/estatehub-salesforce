import { createElement } from "@lwc/engine-dom";
import EstatePropertyList from "c/estatePropertyList";
import searchCatalog from "@salesforce/apex/PropertyController.searchCatalog";
import getMyFavoriteIds from "@salesforce/apex/FavoriteController.getMyFavoriteIds";

jest.mock("@salesforce/user/isGuest", () => ({ default: true }), {
  virtual: true
});

jest.mock(
  "@salesforce/apex/PropertyController.searchCatalog",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

jest.mock(
  "@salesforce/apex/FavoriteController.getMyFavoriteIds",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

const PAGE = {
  cards: [
    {
      id: "1",
      slug: "a",
      title: "A",
      price: 100000
    }
  ],
  hasMore: false,
  totalCount: 1
};

describe("c-estate-property-list for a guest user", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("does not load favorites and hides favorite controls", async () => {
    searchCatalog.mockResolvedValue(PAGE);

    const element = createElement("c-estate-property-list", {
      is: EstatePropertyList
    });
    document.body.appendChild(element);

    await Promise.resolve();
    await Promise.resolve();

    const cards = element.shadowRoot.querySelectorAll("c-estate-property-card");

    expect(cards).toHaveLength(1);
    expect(getMyFavoriteIds).not.toHaveBeenCalled();
    expect(cards[0].showFavorite).toBe(false);
  });
});
