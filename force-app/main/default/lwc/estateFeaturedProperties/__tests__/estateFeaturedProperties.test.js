import { createElement } from "@lwc/engine-dom";
import FeaturedProperties from "c/estateFeaturedProperties";
import getFeatured from "@salesforce/apex/PropertyController.getFeatured";
import getMyFavoriteIds from "@salesforce/apex/FavoriteController.getMyFavoriteIds";

// Replace the Apex wire with a controllable test adapter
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

const CARDS = [
  { id: "1", slug: "a", title: "A", price: 100000, featured: true },
  { id: "2", slug: "b", title: "B", price: 200000, featured: true }
];

// Several microtask turns: the favorites promise, its then/catch/finally chain and the re-render
// Ten chained microtask turns: enough for the favorites then/catch/finally chain and the re-render
const flushPromises = () =>
  Array.from({ length: 10 }).reduce(
    (chain) => chain.then(() => undefined),
    Promise.resolve()
  );

function mount() {
  const element = createElement("c-estate-featured-properties", {
    is: FeaturedProperties
  });
  document.body.appendChild(element);
  return element;
}

describe("c-estate-featured-properties", () => {
  beforeEach(() => {
    getMyFavoriteIds.mockResolvedValue([]);
  });

  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("renders a card per featured item", async () => {
    const element = mount();
    getFeatured.emit(CARDS);
    await flushPromises();
    const cards = element.shadowRoot.querySelectorAll("c-estate-property-card");
    expect(cards.length).toBe(2);
  });

  it("hides the section when there are no featured items", async () => {
    const element = mount();
    getFeatured.emit([]);
    await flushPromises();
    const grid = element.shadowRoot.querySelector(
      '[data-testid="featured-grid"]'
    );
    expect(grid).toBeNull();
  });

  it("shows the error panel when loading fails", async () => {
    const element = mount();
    getFeatured.error();
    await flushPromises();
    const panel = element.shadowRoot.querySelector("c-estate-error-panel");
    expect(panel).not.toBeNull();
  });

  it("shows the favorite state on cards for an authenticated user", async () => {
    getMyFavoriteIds.mockResolvedValue(["2"]);
    const element = mount();
    getFeatured.emit(CARDS);
    await flushPromises();

    const cards = element.shadowRoot.querySelectorAll("c-estate-property-card");
    expect(cards[0].showFavorite).toBe(true);
    expect(cards[0].favoriteState).toBe(false);
    expect(cards[1].favoriteState).toBe(true);
  });

  it("renders cards only after the favorites are known", async () => {
    let resolveIds;
    getMyFavoriteIds.mockReturnValue(
      new Promise((resolve) => {
        resolveIds = resolve;
      })
    );
    const element = mount();
    getFeatured.emit(CARDS);
    await flushPromises();
    expect(
      element.shadowRoot.querySelectorAll("c-estate-property-card").length
    ).toBe(0);

    resolveIds(["2"]);
    await flushPromises();
    expect(
      element.shadowRoot.querySelectorAll("c-estate-property-card").length
    ).toBe(2);
  });
});
