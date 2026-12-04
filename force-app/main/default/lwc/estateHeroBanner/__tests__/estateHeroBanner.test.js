import { createElement } from "@lwc/engine-dom";
import EstateHeroBanner from "c/estateHeroBanner";

// The stock navigation stub cannot report calls; this one records every Navigate
const mockNavigate = jest.fn();
jest.mock("lightning/navigation", () => {
  const Navigate = Symbol("Navigate");
  const NavigationMixin = (Base) =>
    class extends Base {
      [Navigate](pageRef) {
        mockNavigate(pageRef);
      }
    };
  NavigationMixin.Navigate = Navigate;
  return { NavigationMixin };
});

describe("c-estate-hero-banner", () => {
  afterEach(() => {
    // The jsdom instance is shared across test cases, so reset the DOM
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    mockNavigate.mockClear();
  });

  it("dispatches quicksearch with the typed query", () => {
    // Arrange: mount the component
    const element = createElement("c-estate-hero-banner", {
      is: EstateHeroBanner
    });
    document.body.appendChild(element);

    const handler = jest.fn();
    element.addEventListener("quicksearch", handler);

    // Act: type a query and submit
    const input = element.shadowRoot.querySelector(
      '[data-testid="hero-search-input"]'
    );
    input.value = "Berlin";
    input.dispatchEvent(new CustomEvent("input"));

    element.shadowRoot
      .querySelector('[data-testid="hero-search-submit"]')
      .click();

    // Assert: event fired once, carrying the typed query
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].detail.query).toBe("Berlin");
  });

  it("navigates to the catalog with the trimmed query in c__q", () => {
    const element = createElement("c-estate-hero-banner", {
      is: EstateHeroBanner
    });
    document.body.appendChild(element);

    const input = element.shadowRoot.querySelector(
      '[data-testid="hero-search-input"]'
    );
    input.value = " Munich ";
    input.dispatchEvent(new CustomEvent("input"));
    element.shadowRoot
      .querySelector("form")
      .dispatchEvent(new CustomEvent("submit", { cancelable: true }));

    expect(mockNavigate).toHaveBeenCalledWith({
      type: "comm__namedPage",
      attributes: { name: "Properties__c" },
      state: { c__q: "Munich" }
    });
  });

  it("opens the full catalog when the query is empty", () => {
    const element = createElement("c-estate-hero-banner", {
      is: EstateHeroBanner
    });
    document.body.appendChild(element);

    element.shadowRoot
      .querySelector("form")
      .dispatchEvent(new CustomEvent("submit", { cancelable: true }));

    expect(mockNavigate).toHaveBeenCalledWith({
      type: "comm__namedPage",
      attributes: { name: "Properties__c" }
    });
  });
});
