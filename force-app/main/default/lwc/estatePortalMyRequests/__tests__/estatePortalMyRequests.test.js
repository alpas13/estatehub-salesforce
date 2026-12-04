import { createElement } from "@lwc/engine-dom";
import EstatePortalMyRequests from "c/estatePortalMyRequests";
import getMyRequests from "@salesforce/apex/PortalController.getMyRequests";
import { refreshApex } from "@salesforce/apex";

jest.mock(
  "@salesforce/apex/PortalController.getMyRequests",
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
    name: "VR-0001",
    propertyTitle: "Bright Berlin Loft",
    propertySlug: "berlin-loft",
    preferredDate: "2026-10-15T13:00:00.000Z",
    status: "New",
    createdDate: "2026-10-12T13:00:00.000Z"
  },
  {
    name: "VR-0002",
    propertyTitle: "Spacious Munich Flat",
    propertySlug: "munich-flat",
    preferredDate: "2026-10-22T13:00:00.000Z",
    status: "Scheduled",
    createdDate: "2026-10-12T13:00:00.000Z"
  }
];

function mount() {
  const element = createElement("c-estate-portal-my-requests", {
    is: EstatePortalMyRequests
  });
  document.body.appendChild(element);
  return element;
}

const rows = (el) => el.shadowRoot.querySelectorAll("tbody tr");

describe("c-estate-portal-my-requests", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("renders one row per request with a slug link", async () => {
    const element = mount();
    getMyRequests.emit(ROWS);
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
    getMyRequests.emit(ROWS);
    await Promise.resolve();

    const table = element.shadowRoot.querySelector(
      '[data-testid="requests-table"]'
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
      "Preferred",
      "Submitted",
      undefined
    ]);
  });

  it("maps each status to its badge class", async () => {
    const element = mount();
    getMyRequests.emit(ROWS);
    await Promise.resolve();

    const badge = (i) => rows(element)[i].querySelector("span").className;
    expect(badge(0)).toContain("estate-badge_info");
    expect(badge(1)).toContain("estate-badge_warning");
  });

  it("falls back to the neutral badge for an unknown status", async () => {
    const element = mount();
    getMyRequests.emit([{ ...ROWS[0], status: "Something Else" }]);
    await Promise.resolve();

    expect(rows(element)[0].querySelector("span").className).toContain(
      "estate-badge_neutral"
    );
  });

  it("passes the raw dates to the formatter, not preformatted text", async () => {
    const element = mount();
    getMyRequests.emit(ROWS);
    await Promise.resolve();

    const dates = element.shadowRoot.querySelectorAll(
      "lightning-formatted-date-time"
    );
    expect(dates[0].value).toBe(ROWS[0].preferredDate);
    expect(dates[1].value).toBe(ROWS[0].createdDate);
  });

  it("shows the empty state when there are no requests", async () => {
    const element = mount();
    getMyRequests.emit([]);
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector('[data-testid="requests-empty"]')
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="requests-table"]')
    ).toBeNull();
  });

  it("shows the error panel and no table when the wire fails", async () => {
    const element = mount();
    getMyRequests.error();
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector("c-estate-error-panel")
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="requests-empty"]')
    ).toBeNull();
  });

  it("revalidates the cached result exactly once", async () => {
    const element = mount();
    getMyRequests.emit(ROWS);
    await Promise.resolve();
    getMyRequests.emit(ROWS);
    await Promise.resolve();

    expect(refreshApex).toHaveBeenCalledTimes(1);
    expect(rows(element).length).toBe(2);
  });
});
