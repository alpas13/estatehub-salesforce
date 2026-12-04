import { createElement } from "@lwc/engine-dom";
import EstatePropertyDetail from "c/estatePropertyDetail";
import getBySlug from "@salesforce/apex/PropertyController.getBySlug";
import getImages from "@salesforce/apex/PropertyImageController.getImages";
import getMyContactId from "@salesforce/apex/PortalController.getMyContactId";
import getMyFavoriteIds from "@salesforce/apex/FavoriteController.getMyFavoriteIds";

Element.prototype.scrollIntoView = jest.fn();

jest.mock(
  "@salesforce/apex/PropertyController.getBySlug",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);
// The detail renders the gallery child, which wires getImages — stub it so it mounts cleanly
jest.mock(
  "@salesforce/apex/PropertyImageController.getImages",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

jest.mock(
  "@salesforce/apex/PortalController.getMyContactId",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

jest.mock(
  "@salesforce/apex/FavoriteController.getMyFavoriteIds",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

function mount() {
  const element = createElement("c-estate-property-detail", {
    is: EstatePropertyDetail
  });
  element.slug = "loft";
  document.body.appendChild(element);
  return element;
}

describe("c-estate-property-detail", () => {
  beforeEach(() => {
    getMyContactId.mockResolvedValue(null);
    getMyFavoriteIds.mockResolvedValue([]);
  });
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("shows a not-found panel when the slug is unknown", async () => {
    const element = mount();
    getBySlug.emit(null); // null is the expected "unknown slug" state, not an error
    await Promise.resolve();

    const panel = element.shadowRoot.querySelector("c-estate-error-panel");
    expect(panel).not.toBeNull();
    expect(panel.variant).toBe("notFound");
  });

  it("renders the property when data arrives", async () => {
    const element = mount();
    getImages.emit([]);
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 500000,
      currencyIso: "EUR"
    });
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector('[data-testid="property-detail"]')
    ).not.toBeNull();
  });

  it("keeps the request form closed until the visitor asks for it", async () => {
    const element = mount();
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 500000,
      currencyIso: "EUR"
    });
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector("c-estate-viewing-request-form")
    ).toBeNull();

    element.shadowRoot.querySelector('[data-testid="request-cta"]').click();
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector("c-estate-viewing-request-form")
    ).not.toBeNull();
  });

  it("replaces the form with a confirmation once a request went out", async () => {
    const element = mount();
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 500000,
      currencyIso: "EUR"
    });
    await Promise.resolve();
    element.shadowRoot.querySelector('[data-testid="request-cta"]').click();
    await Promise.resolve();

    element.shadowRoot
      .querySelector("c-estate-viewing-request-form")
      .dispatchEvent(
        new CustomEvent("submitted", {
          detail: { requestName: "VR-0007" },
          bubbles: true,
          composed: true
        })
      );
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector("c-estate-viewing-request-form")
    ).toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="request-confirmation"]')
    ).not.toBeNull();
  });

  it("passes the signed-in visitor's contact to the offer form", async () => {
    getMyContactId.mockResolvedValue("003000000000001AAA");
    const element = mount();
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 500000,
      currencyIso: "EUR"
    });
    // One tick for the Apex promise, one for the re-render.
    await Promise.resolve();
    await Promise.resolve();

    element.shadowRoot.querySelector('[data-testid="offer-cta"]').click();
    await Promise.resolve();

    const form = element.shadowRoot.querySelector("c-estate-offer-form");
    expect(form.contactId).toBe("003000000000001AAA");
    expect(form.propertySummary).toBe("Nice Loft · Listing €500,000");
  });

  it("adds the monthly unit to both prices of a rental", async () => {
    const element = mount();
    getImages.emit([]);
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 1000,
      currencyIso: "EUR",
      dealType: "Rent"
    });
    await Promise.resolve();

    const prices = element.shadowRoot.querySelectorAll(".estate-detail__price");
    expect(prices.length).toBe(2);
    prices.forEach((price) => {
      expect(
        price.querySelector(".estate-detail__price-unit").textContent
      ).toBe("/ mo");
      expect(price.querySelector(".slds-assistive-text").textContent).toBe(
        "per month"
      );
    });
  });

  it("shows the favorite button with the saved state once it is known", async () => {
    getMyFavoriteIds.mockResolvedValue(["1"]);
    const element = mount();
    getImages.emit([]);
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 500000,
      currencyIso: "EUR"
    });
    await Promise.resolve();
    await Promise.resolve();

    const fav = element.shadowRoot.querySelector("c-estate-favorite-button");
    expect(fav).not.toBeNull();
    expect(fav.variant).toBe("text");
    expect(fav.initialState).toBe(true);
  });

  it("offers the mortgage calculator for a sale but not for a rental", async () => {
    const element = mount();
    getImages.emit([]);
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 1000,
      currencyIso: "EUR",
      dealType: "Rent"
    });
    await Promise.resolve();
    expect(
      element.shadowRoot.querySelector("c-estate-mortgage-calculator")
    ).toBeNull();

    getBySlug.emit({
      id: "2",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 500000,
      currencyIso: "EUR",
      dealType: "Sale"
    });
    await Promise.resolve();
    expect(
      element.shadowRoot.querySelector("c-estate-mortgage-calculator")
    ).not.toBeNull();
  });

  it("leaves no empty request section while the form is closed", async () => {
    const element = mount();
    getImages.emit([]);
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 500000,
      currencyIso: "EUR"
    });
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector(".estate-detail__request")
    ).toBeNull();
  });

  it("reserves room at the page bottom for the mobile action bar while mounted", () => {
    const element = mount();
    const inset = () =>
      document.documentElement.style.getPropertyValue(
        "--estate-page-bottom-inset"
      );
    expect(inset()).toBe("4.5rem");

    document.body.removeChild(element);
    expect(inset()).toBe("");
  });

  it("shows the favorite as an icon on small screens", async () => {
    const original = window.matchMedia;
    window.matchMedia = () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {}
    });
    getMyFavoriteIds.mockResolvedValue([]);
    const element = mount();
    getImages.emit([]);
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 500000,
      currencyIso: "EUR"
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector("c-estate-favorite-button").variant
    ).toBe("icon");
    window.matchMedia = original;
  });

  it("leaves no empty offer section while the offer form is closed", async () => {
    const element = mount();
    getImages.emit([]);
    getBySlug.emit({
      id: "1",
      slug: "loft",
      title: "Nice Loft",
      city: "Berlin",
      price: 500000,
      currencyIso: "EUR"
    });
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector(".estate-detail__offer")
    ).toBeNull();
  });
});
