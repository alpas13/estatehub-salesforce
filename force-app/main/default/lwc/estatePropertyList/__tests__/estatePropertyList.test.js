import { createElement } from "@lwc/engine-dom";
import EstatePropertyList from "c/estatePropertyList";
import searchCatalog from "@salesforce/apex/PropertyController.searchCatalog";
import getMyFavoriteIds from "@salesforce/apex/FavoriteController.getMyFavoriteIds";

// searchCatalog is called imperatively (not @wire), so a resolved jest.fn is enough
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
    },
    {
      id: "2",
      slug: "b",
      title: "B",
      price: 200000
    }
  ],
  hasMore: false,
  totalCount: 2
};

// Ten chained microtask turns: enough for the favorites then/catch/finally chain and the re-render
const flushPromises = () =>
  Array.from({ length: 10 }).reduce(
    (chain) => chain.then(() => undefined),
    Promise.resolve()
  );

describe("c-estate-property-list", () => {
  beforeEach(() => {
    getMyFavoriteIds.mockResolvedValue(["2"]);
  });

  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("renders one card per result once the page resolves", async () => {
    searchCatalog.mockResolvedValue(PAGE);
    const element = createElement("c-estate-property-list", {
      is: EstatePropertyList
    });
    document.body.appendChild(element);

    await flushPromises();

    const cards = element.shadowRoot.querySelectorAll("c-estate-property-card");
    expect(cards.length).toBe(2);
  });

  it("asks the catalog to reset filters from the empty state", async () => {
    searchCatalog.mockResolvedValue({
      cards: [],
      hasMore: false,
      totalCount: 0
    });
    const element = createElement("c-estate-property-list", {
      is: EstatePropertyList
    });
    const handler = jest.fn();
    element.addEventListener("filtersreset", handler);
    document.body.appendChild(element);
    await flushPromises();

    const panel = element.shadowRoot.querySelector("c-estate-error-panel");
    expect(panel.heading).toBe("No properties found");
    expect(panel.actionLabel).toBe("Reset filters");
    panel.dispatchEvent(new CustomEvent("action"));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("marks the favorited cards for an authenticated user", async () => {
    searchCatalog.mockResolvedValue(PAGE);
    getMyFavoriteIds.mockResolvedValue([PAGE.cards[1].id]);

    const element = createElement("c-estate-property-list", {
      is: EstatePropertyList
    });
    document.body.appendChild(element);

    await flushPromises();

    const cards = element.shadowRoot.querySelectorAll("c-estate-property-card");

    expect(cards).toHaveLength(2);
    expect(cards[0].showFavorite).toBe(true);
    expect(cards[0].favoriteState).toBe(false);
    expect(cards[1].favoriteState).toBe(true);
  });

  it("renders cards only after the favorites are known", async () => {
    searchCatalog.mockResolvedValue(PAGE);
    let resolveIds;
    getMyFavoriteIds.mockReturnValue(
      new Promise((resolve) => {
        resolveIds = resolve;
      })
    );

    const element = createElement("c-estate-property-list", {
      is: EstatePropertyList
    });
    document.body.appendChild(element);
    await flushPromises();

    expect(
      element.shadowRoot.querySelectorAll("c-estate-property-card")
    ).toHaveLength(0);

    resolveIds([PAGE.cards[1].id]);
    await flushPromises();

    const cards = element.shadowRoot.querySelectorAll("c-estate-property-card");
    expect(cards).toHaveLength(2);
    expect(cards[1].favoriteState).toBe(true);
  });
});
