import { createElement } from "@lwc/engine-dom";
import EstateResultsHeader from "c/estateResultsHeader";

const createComponent = ({ status, totalCount, filters = {} }) => {
  const element = createElement("c-estate-results-header", {
    is: EstateResultsHeader
  });
  element.status = status;
  element.totalCount = totalCount;
  element.filters = filters;
  document.body.appendChild(element);
  return element;
};

const getResultCount = (element) =>
  element.shadowRoot.querySelector(".estate-results__count");

describe("c-estate-results-header", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("displays loading message while results are loading", () => {
    const element = createComponent({ status: "loading", totalCount: 0 });

    expect(getResultCount(element).textContent).toBe("Loading properties...");
  });

  it("displays an empty message when loading fails", () => {
    const element = createComponent({ status: "error", totalCount: 0 });

    expect(getResultCount(element).textContent).toBe("");
  });

  it("displays a message when no properties are found", () => {
    const element = createComponent({ status: "loaded", totalCount: 0 });

    expect(getResultCount(element).textContent).toBe("No properties found");
  });

  it("uses the singular form for one property", () => {
    const element = createComponent({ status: "loaded", totalCount: 1 });

    expect(getResultCount(element).textContent).toBe("1 result");
  });

  it("uses the plural form for multiple properties", () => {
    const element = createComponent({ status: "loaded", totalCount: 2 });

    expect(getResultCount(element).textContent).toBe("2 results");
  });

  it("dispatches the selected chip key", () => {
    const element = createComponent({
      status: "loaded",
      totalCount: 2,
      filters: { city: "Berlin" }
    });
    const handler = jest.fn();
    element.addEventListener("filterremove", handler);

    element.shadowRoot
      .querySelector('[data-key="city"]')
      .dispatchEvent(new MouseEvent("click"));

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].detail).toEqual({ key: "city" });
  });

  it("shows the search keyword as the first chip", () => {
    const element = createComponent({
      status: "loaded",
      totalCount: 1,
      filters: { keyword: "Munich", city: "Berlin" }
    });

    const chips = element.shadowRoot.querySelectorAll(".estate-results__chip");
    expect(chips[0].textContent).toContain("“Munich”");
    expect(
      element.shadowRoot
        .querySelector('[data-key="keyword"]')
        .getAttribute("aria-label")
    ).toBe("Remove search: Munich");
  });
});
