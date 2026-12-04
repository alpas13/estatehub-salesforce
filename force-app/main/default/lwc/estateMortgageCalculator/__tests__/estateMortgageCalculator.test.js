import { createElement } from "@lwc/engine-dom";
import EstateMortgageCalculator from "c/estateMortgageCalculator";

describe("c-estate-mortgage-calculator", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  function mount(props) {
    const element = createElement("c-estate-mortgage-calculator", {
      is: EstateMortgageCalculator
    });
    // connectedCallback snapshots the @api defaults once, so set them before mount
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
  }

  it("computes an annuity monthly payment", async () => {
    const element = mount({
      defaultPrice: 300000,
      defaultDownPayment: 60000,
      defaultRate: 5,
      defaultTermYears: 25
    });
    await Promise.resolve();

    const formatted = element.shadowRoot.querySelector(
      "lightning-formatted-number"
    );
    expect(formatted).not.toBeNull();
    expect(Math.round(formatted.value)).toBe(1403);
  });

  it("shows a validation alert when the down payment exceeds the price", async () => {
    const element = mount({
      defaultPrice: 100000,
      defaultDownPayment: 200000,
      defaultRate: 5,
      defaultTermYears: 25
    });
    await Promise.resolve();

    expect(element.shadowRoot.querySelector('[role="alert"]')).not.toBeNull();
    expect(
      element.shadowRoot.querySelector("lightning-formatted-number")
    ).toBeNull();
  });
});
