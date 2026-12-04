import { createElement } from "@lwc/engine-dom";
import EstatePropertySearchBar from "c/estatePropertySearchBar";

// getCatalogFacets is a @wire adapter; Jest has no server, so replace it with a test adapter
jest.mock(
  "@salesforce/apex/PropertyController.getCatalogFacets",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

describe("c-estate-property-search-bar", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("emits filterschange with a numeric priceMin on change", () => {
    const element = createElement("c-estate-property-search-bar", {
      is: EstatePropertySearchBar
    });
    document.body.appendChild(element);

    const handler = jest.fn();
    element.addEventListener("filterschange", handler);

    const min = element.shadowRoot.querySelector(
      '[data-testid="filter-price-min"]'
    );
    min.value = "100000";
    min.dispatchEvent(new CustomEvent("change"));

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].detail.priceMin).toBe(100000);
  });

  it("emits filterschange with a numeric bedrooms minimum from the select", () => {
    const element = createElement("c-estate-property-search-bar", {
      is: EstatePropertySearchBar
    });
    document.body.appendChild(element);

    const handler = jest.fn();
    element.addEventListener("filterschange", handler);

    const beds = element.shadowRoot.querySelector(
      '[data-testid="filter-bedrooms"]'
    );
    beds.value = "3";
    beds.dispatchEvent(new CustomEvent("change"));

    expect(handler.mock.calls[0][0].detail.bedrooms).toBe(3);
  });

  it("shows the current filter values in the number fields", () => {
    const element = createElement("c-estate-property-search-bar", {
      is: EstatePropertySearchBar
    });
    element.filters = { priceMin: 100000, priceMax: 500000, areaMin: 60 };
    document.body.appendChild(element);

    const value = (id) =>
      element.shadowRoot.querySelector(`[data-testid="${id}"]`).value;
    expect(value("filter-price-min")).toBe("100000");
    expect(value("filter-price-max")).toBe("500000");
    expect(value("filter-area")).toBe("60");
  });
});
