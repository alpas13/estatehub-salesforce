import { createElement } from "@lwc/engine-dom";
import EstatePortalDashboard from "c/estatePortalDashboard";
import getDashboardSummary from "@salesforce/apex/PortalController.getDashboardSummary";
import { refreshApex } from "@salesforce/apex";

jest.mock(
  "@salesforce/apex/PortalController.getDashboardSummary",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

jest.mock("@salesforce/apex", () => ({ refreshApex: jest.fn() }), {
  virtual: true
});

function mount() {
  const element = createElement("c-estate-portal-dashboard", {
    is: EstatePortalDashboard
  });
  document.body.appendChild(element);
  return element;
}

describe("c-estate-portal-dashboard", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("shows the skeleton before the wire resolves", () => {
    const element = mount();
    expect(
      element.shadowRoot.querySelector('[data-testid="dashboard-loading"]')
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="kpi-favorites"]')
    ).toBeNull();
  });

  it("renders three KPI tiles when there is data", async () => {
    const element = mount();
    getDashboardSummary.emit({ favorites: 3, activeRequests: 1, offers: 2 });
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector('[data-testid="kpi-favorites"]')
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="kpi-requests"]')
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="kpi-offers"]')
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="dashboard-empty"]')
    ).toBeNull();
  });

  it("labels each tile with its number and noun", async () => {
    const element = mount();
    getDashboardSummary.emit({ favorites: 3, activeRequests: 1, offers: 2 });
    await Promise.resolve();

    const favorites = element.shadowRoot.querySelector(
      '[data-testid="kpi-favorites"]'
    );
    expect(favorites.getAttribute("aria-label")).toBe("3 saved favorites");
  });

  it("shows the onboarding CTA when all counters are zero", async () => {
    const element = mount();
    getDashboardSummary.emit({ favorites: 0, activeRequests: 0, offers: 0 });
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector('[data-testid="dashboard-empty"]')
    ).not.toBeNull();

    const empty = element.shadowRoot.querySelector(
      '[data-testid="dashboard-empty"]'
    );

    expect(empty.querySelector("h2").textContent).toBe("Nothing saved yet");
    expect(
      element.shadowRoot.querySelector('[data-testid="kpi-favorites"]')
    ).toBeNull();
    // The CTA must not compete with a second "Browse properties" shortcut.
    expect(element.shadowRoot.querySelector(".estate-quick-links")).toBeNull();
  });

  it("renders the error panel and no tiles when the wire fails", async () => {
    const element = mount();
    getDashboardSummary.error();
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector("c-estate-error-panel")
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="kpi-favorites"]')
    ).toBeNull();
  });

  it("confirms the cached dashboard with the server exactly once", async () => {
    mount();
    getDashboardSummary.emit(0);
    await Promise.resolve();

    expect(refreshApex).toHaveBeenCalledTimes(0);

    getDashboardSummary.emit({ favorites: 1, activeRequests: 0, offers: 0 });
    await Promise.resolve();

    expect(refreshApex).toHaveBeenCalledTimes(1);
  });
});
