import { createElement } from "@lwc/engine-dom";
import EstatePropertyCatalog from "c/estatePropertyCatalog";
import { CurrentPageReference } from "lightning/navigation";

// Stock stub: CurrentPageReference only. This one also records Navigate(pageRef, replace)
const mockNavigate = jest.fn();
jest.mock("lightning/navigation", () => {
  const {
    createTestWireAdapter
  } = require("@salesforce/wire-service-jest-util");
  const Navigate = Symbol("Navigate");
  const NavigationMixin = (Base) =>
    class extends Base {
      [Navigate](pageRef, replace) {
        mockNavigate(pageRef, replace);
      }
    };
  NavigationMixin.Navigate = Navigate;
  return {
    CurrentPageReference: createTestWireAdapter(jest.fn()),
    NavigationMixin
  };
});

const CATALOG_PAGE = {
  type: "comm__namedPage",
  attributes: { name: "Properties__c" },
  state: { c__q: "Munich" }
};

describe("c-estate-property-catalog", () => {
  beforeAll(() => {
    // jsdom does not implement the modal dialog API
    HTMLDialogElement.prototype.showModal = jest.fn();
    HTMLDialogElement.prototype.close = jest.fn();
  });

  afterEach(() => {
    // The jsdom instance is shared across test cases in a single file so reset the DOM
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    mockNavigate.mockClear();
  });

  it("clears a filter when its chip is removed", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    const searchBar = element.shadowRoot.querySelector(
      "c-estate-property-search-bar"
    );

    searchBar.dispatchEvent(
      new CustomEvent("filterschange", {
        detail: { ...searchBar.filters, city: "Berlin" }
      })
    );
    await Promise.resolve();

    const header = element.shadowRoot.querySelector("c-estate-results-header");
    header.dispatchEvent(
      new CustomEvent("filterremove", { detail: { key: "city" } })
    );
    await Promise.resolve();

    expect(searchBar.filters.city).toBe("");
  });

  it("clears both price bounds when the price chip is removed", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    const searchBar = element.shadowRoot.querySelector(
      "c-estate-property-search-bar"
    );

    searchBar.dispatchEvent(
      new CustomEvent("filterschange", {
        detail: { ...searchBar.filters, priceMin: 100000, priceMax: 300000 }
      })
    );
    await Promise.resolve();

    const header = element.shadowRoot.querySelector("c-estate-results-header");
    header.dispatchEvent(
      new CustomEvent("filterremove", { detail: { key: "price" } })
    );
    await Promise.resolve();

    expect(searchBar.filters.priceMin).toBeNull();
    expect(searchBar.filters.priceMax).toBeNull();
  });

  it("counts the price range as one active filter on the filters button", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    const searchBar = element.shadowRoot.querySelector(
      "c-estate-property-search-bar"
    );
    const button = element.shadowRoot.querySelector(
      '[data-testid="filters-open"]'
    );
    expect(button.textContent.trim()).toBe("Filters");

    searchBar.dispatchEvent(
      new CustomEvent("filterschange", {
        detail: {
          ...searchBar.filters,
          city: "Berlin",
          priceMin: 100000,
          priceMax: 300000
        }
      })
    );
    await Promise.resolve();

    expect(button.textContent.trim()).toBe("Filters (2)");
  });

  it("opens the filters dialog from the filters button", () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);

    element.shadowRoot.querySelector('[data-testid="filters-open"]').click();

    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
  });

  it("applies the sheet's draft filters only when Apply is pressed", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    element.shadowRoot.querySelector('[data-testid="filters-open"]').click();
    await Promise.resolve();

    const [sidebar, sheet] = element.shadowRoot.querySelectorAll(
      "c-estate-property-search-bar"
    );
    sheet.dispatchEvent(
      new CustomEvent("filterschange", {
        detail: { ...sheet.filters, city: "Berlin" }
      })
    );
    await Promise.resolve();
    expect(sidebar.filters.city).toBe("");

    element.shadowRoot.querySelector('[data-testid="filters-apply"]').click();
    await Promise.resolve();
    expect(sidebar.filters.city).toBe("Berlin");
    expect(HTMLDialogElement.prototype.close).toHaveBeenCalled();
  });

  it("takes the keyword from the c__q URL parameter", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);

    CurrentPageReference.emit({
      type: "comm__namedPage",
      state: { c__q: " Munich " }
    });
    await Promise.resolve();

    const list = element.shadowRoot.querySelector("c-estate-property-list");
    expect(list.filters.keyword).toBe("Munich");
  });

  it("keeps the keyword when another filter changes", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    CurrentPageReference.emit({
      type: "comm__namedPage",
      state: { c__q: "Munich" }
    });
    await Promise.resolve();

    const searchBar = element.shadowRoot.querySelector(
      "c-estate-property-search-bar"
    );
    searchBar.dispatchEvent(
      new CustomEvent("filterschange", {
        detail: { ...searchBar.filters, city: "Berlin" }
      })
    );
    await Promise.resolve();

    const list = element.shadowRoot.querySelector("c-estate-property-list");
    expect(list.filters).toMatchObject({ keyword: "Munich", city: "Berlin" });
  });

  it("clears the keyword on reset", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    CurrentPageReference.emit({
      type: "comm__namedPage",
      state: { c__q: "Munich" }
    });
    await Promise.resolve();

    element.shadowRoot
      .querySelector("c-estate-results-header")
      .dispatchEvent(new CustomEvent("filtersreset"));
    await Promise.resolve();

    const list = element.shadowRoot.querySelector("c-estate-property-list");
    expect(list.filters.keyword).toBe("");
  });

  it("resets the filters when the empty list asks for it", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    CurrentPageReference.emit({
      type: "comm__namedPage",
      state: { c__q: "Munich" }
    });
    await Promise.resolve();

    const list = element.shadowRoot.querySelector("c-estate-property-list");
    list.dispatchEvent(new CustomEvent("filtersreset"));
    await Promise.resolve();

    expect(list.filters.keyword).toBe("");
  });

  it("drops c__q from the URL when the keyword chip is removed", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    CurrentPageReference.emit(CATALOG_PAGE);
    await Promise.resolve();

    element.shadowRoot
      .querySelector("c-estate-results-header")
      .dispatchEvent(
        new CustomEvent("filterremove", { detail: { key: "keyword" } })
      );

    expect(mockNavigate).toHaveBeenCalledWith(
      { ...CATALOG_PAGE, state: { c__q: undefined } },
      true
    );
  });

  it("drops c__q from the URL on reset", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    CurrentPageReference.emit(CATALOG_PAGE);
    await Promise.resolve();

    element.shadowRoot
      .querySelector("c-estate-results-header")
      .dispatchEvent(new CustomEvent("filtersreset"));

    expect(mockNavigate).toHaveBeenCalledWith(
      { ...CATALOG_PAGE, state: { c__q: undefined } },
      true
    );
  });

  it("leaves the URL alone when another chip is removed", async () => {
    const element = createElement("c-estate-property-catalog", {
      is: EstatePropertyCatalog
    });
    document.body.appendChild(element);
    CurrentPageReference.emit(CATALOG_PAGE);
    await Promise.resolve();

    element.shadowRoot
      .querySelector("c-estate-results-header")
      .dispatchEvent(
        new CustomEvent("filterremove", { detail: { key: "city" } })
      );

    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
