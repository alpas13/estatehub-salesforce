import { createElement } from "@lwc/engine-dom";
import EstatePortalMyOffers from "c/estatePortalMyOffers";
import getMyOffers from "@salesforce/apex/PortalController.getMyOffers";
import { refreshApex } from "@salesforce/apex";

jest.mock(
  "@salesforce/apex/PortalController.getMyOffers",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

jest.mock("@salesforce/apex", () => ({ refreshApex: jest.fn() }), {
  virtual: true
});

const ROWS = [
  {
    name: "OF-0001",
    propertyTitle: "Bright Berlin Loft",
    propertySlug: "berlin-loft",
    amount: 450000,
    currencyIso: "EUR",
    status: "Submitted",
    submittedDate: "2026-10-10T13:00:00.000Z"
  },
  {
    name: "OF-0002",
    propertyTitle: "Spacious Munich Flat",
    propertySlug: "munich-flat",
    amount: 465000,
    currencyIso: "EUR",
    status: "Under Review",
    submittedDate: "2026-10-11T13:00:00.000Z"
  }
];

function mount() {
  const element = createElement("c-estate-portal-my-offers", {
    is: EstatePortalMyOffers
  });
  document.body.appendChild(element);
  return element;
}

const rows = (el) => el.shadowRoot.querySelectorAll("tbody tr");

describe("c-estate-portal-my-offers", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("renders one row per offer with a slug link", async () => {
    const element = mount();
    getMyOffers.emit(ROWS);
    await Promise.resolve();

    expect(rows(element).length).toBe(2);
    expect(rows(element)[0].querySelector("a").href).toContain(
      "/property/berlin-loft"
    );
    expect(rows(element)[0].querySelector("a").textContent).toBe(
      "Bright Berlin Loft"
    );
  });

  it("keeps table roles and labels the cells for the phone card layout", async () => {
    const element = mount();
    getMyOffers.emit(ROWS);
    await Promise.resolve();

    const table = element.shadowRoot.querySelector(
      '[data-testid="offers-table"]'
    );
    const cells = [...rows(element)[0].querySelectorAll("td")];
    expect(table.getAttribute("role")).toBe("table");
    expect(rows(element)[0].getAttribute("role")).toBe("row");
    expect(cells.map((td) => td.getAttribute("role"))).toEqual([
      "cell",
      "cell",
      "cell",
      "cell"
    ]);
    expect(cells.map((td) => td.dataset.label)).toEqual([
      undefined,
      "Amount",
      "Submitted",
      undefined
    ]);
  });

  it("maps each status to its badge class", async () => {
    const element = mount();
    getMyOffers.emit(ROWS);
    await Promise.resolve();

    const badge = (i) => rows(element)[i].querySelector("span").className;
    expect(badge(0)).toContain("estate-badge_info");
    expect(badge(1)).toContain("estate-badge_warning");
  });

  it("falls back to the neutral badge for an unknown status", async () => {
    const element = mount();
    getMyOffers.emit([{ ...ROWS[0], status: "Something Else" }]);
    await Promise.resolve();

    expect(rows(element)[0].querySelector("span").className).toContain(
      "estate-badge_neutral"
    );
  });

  it("passes amount and currency to the formatter", async () => {
    const element = mount();
    getMyOffers.emit(ROWS);
    await Promise.resolve();

    const money = element.shadowRoot.querySelector(
      "lightning-formatted-number"
    );
    expect(money.value).toBe(450000);
    expect(money.currencyCode).toBe("EUR");
    expect(money.formatStyle).toBe("currency");
  });

  it("passes the raw date to the formatter, not preformatted text", async () => {
    const element = mount();
    getMyOffers.emit(ROWS);
    await Promise.resolve();

    const dates = element.shadowRoot.querySelectorAll(
      "lightning-formatted-date-time"
    );
    expect(dates[0].value).toBe(ROWS[0].submittedDate);
  });

  it("shows the empty state when there are no offers", async () => {
    const element = mount();
    getMyOffers.emit([]);
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector('[data-testid="offers-empty"]')
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="offers-table"]')
    ).toBeNull();
  });

  it("shows the error panel and no table when the wire fails", async () => {
    const element = mount();
    getMyOffers.error();
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector("c-estate-error-panel")
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="offers-empty"]')
    ).toBeNull();
  });

  it("revalidates the cached result exactly once", async () => {
    const element = mount();
    getMyOffers.emit(ROWS);
    await Promise.resolve();
    getMyOffers.emit(ROWS);
    await Promise.resolve();

    expect(refreshApex).toHaveBeenCalledTimes(1);
    expect(rows(element).length).toBe(2);
  });
});
