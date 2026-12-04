import { createElement } from "@lwc/engine-dom";
import EstatePropertyCard from "c/estatePropertyCard";

const PROPERTY = {
  id: "1",
  slug: "berlin-loft",
  title: "Bright Berlin Loft",
  city: "Berlin",
  price: 450000,
  propertyType: "Apartment",
  bedrooms: 2,
  bathrooms: 1,
  areaSqm: 75,
  featured: true
};

function mountWith(property) {
  const element = createElement("c-estate-property-card", {
    is: EstatePropertyCard
  });
  element.property = property; // set @api before mount, so first render has data
  document.body.appendChild(element);
  return element;
}

function mountWithProps(props) {
  const element = createElement("c-estate-property-card", {
    is: EstatePropertyCard
  });
  element.property = PROPERTY;
  Object.assign(element, props);
  document.body.appendChild(element);
  return element;
}

describe("c-estate-property-card", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("links to the detail page and shows the title", () => {
    const element = mountWith(PROPERTY);

    const link = element.shadowRoot.querySelector(".estate-card__link");
    expect(link.getAttribute("href")).toBe("/property/berlin-loft");

    const title = element.shadowRoot.querySelector(".estate-card__title");
    expect(title.textContent.trim()).toBe("Bright Berlin Loft");
  });

  it("builds the meta line from type, beds, baths and area", () => {
    const element = mountWith(PROPERTY);

    const meta = element.shadowRoot.querySelector(".estate-card__meta");
    expect(meta.textContent.trim()).toBe("Apartment · 2 beds · 1 bath · 75 m²");
  });

  it("shows the monthly price unit for a rental", () => {
    const element = mountWith({ ...PROPERTY, dealType: "Rent" });

    const priceUnit = element.shadowRoot.querySelector(
      ".estate-card__price-unit"
    );
    expect(priceUnit).not.toBeNull();
    expect(priceUnit.textContent).toBe("/ mo");
  });

  it("does not show the monthly price unit for a sale", () => {
    const element = mountWith({ ...PROPERTY, dealType: "Sale" });

    const priceUnit = element.shadowRoot.querySelector(
      ".estate-card__price-unit"
    );
    expect(priceUnit).toBeNull();
  });

  it("renders zero values and uses plural labels", () => {
    const element = mountWith({
      ...PROPERTY,
      bedrooms: 0,
      bathrooms: 2
    });

    const meta = element.shadowRoot.querySelector(".estate-card__meta");
    expect(meta.textContent.trim()).toBe(
      "Apartment · 0 beds · 2 baths · 75 m²"
    );
  });

  it("omits null values", () => {
    const element = mountWith({
      ...PROPERTY,
      bedrooms: null,
      bathrooms: null,
      areaSqm: null
    });

    const meta = element.shadowRoot.querySelector(".estate-card__meta");
    expect(meta.textContent.trim()).toBe("Apartment");
  });

  it("has no favorite button unless one is asked for", () => {
    const element = mountWith(PROPERTY);

    expect(
      element.shadowRoot.querySelector("c-estate-favorite-button")
    ).toBeNull();
  });

  it("keeps the favorite button outside the card link", () => {
    const element = mountWithProps({ showFavorite: true });

    expect(
      element.shadowRoot.querySelector("c-estate-favorite-button")
    ).not.toBeNull();
    // A button nested in <a> breaks keyboard activation and pollutes the link name.
    expect(
      element.shadowRoot.querySelector(
        ".estate-card__link c-estate-favorite-button"
      )
    ).toBeNull();
  });

  it("switches to the row layout and the inline button for the list variant", () => {
    const element = mountWithProps({ showFavorite: true, variant: "list" });

    expect(
      element.shadowRoot.querySelector(".estate-card--list")
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector("c-estate-favorite-button").variant
    ).toBe("inline");
  });

  it("puts the list favorite over the photo as an icon on phones", () => {
    const original = window.matchMedia;
    window.matchMedia = () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {}
    });
    const element = mountWithProps({ variant: "list", showFavorite: true });

    expect(
      element.shadowRoot.querySelector("c-estate-favorite-button").variant
    ).toBe("icon");
    window.matchMedia = original;
  });

  it("leaves the featured badge out of the list row", () => {
    const element = mountWithProps({ variant: "list" });

    expect(element.shadowRoot.querySelector(".estate-card__badge")).toBeNull();
  });

  it("falls back to the placeholder when the cover image fails to load", async () => {
    const element = mountWith({
      ...PROPERTY,
      coverAssetKey: "https://images.example.com/cover.jpg"
    });

    const img = element.shadowRoot.querySelector(".estate-card__image");
    expect(img).not.toBeNull();

    img.dispatchEvent(new CustomEvent("error"));
    await Promise.resolve();

    expect(element.shadowRoot.querySelector(".estate-card__image")).toBeNull();
  });
});
