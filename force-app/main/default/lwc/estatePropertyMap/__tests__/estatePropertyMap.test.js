import { createElement } from "@lwc/engine-dom";
import EstatePropertyMap from "c/estatePropertyMap";

function mount(props) {
  const el = createElement("c-estate-property-map", { is: EstatePropertyMap });
  Object.assign(el, props);
  document.body.appendChild(el);
  return el;
}

describe("c-estate-property-map", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("renders the map when coordinates are present", () => {
    const el = mount({
      latitude: 52.52,
      longitude: 13.405,
      title: "Nice Loft",
      addressText: "Berlin"
    });
    expect(
      el.shadowRoot.querySelector('[data-testid="property-map"]')
    ).not.toBeNull();
    expect(
      el.shadowRoot.querySelector('[data-testid="map-fallback"]')
    ).toBeNull();
  });

  it("falls back to the address when coordinates are empty", () => {
    const el = mount({
      latitude: null,
      longitude: null,
      addressText: "Main St 1, Berlin"
    });
    expect(
      el.shadowRoot.querySelector('[data-testid="property-map"]')
    ).toBeNull();
    const fb = el.shadowRoot.querySelector('[data-testid="map-fallback"]');
    expect(fb).not.toBeNull();
    expect(fb.textContent).toContain("Main St 1, Berlin");
  });

  it("passes a single marker with capitalised location keys", () => {
    const el = mount({
      latitude: 52.52,
      longitude: 13.405,
      title: "Nice Loft",
      addressText: "Berlin"
    });
    const map = el.shadowRoot.querySelector('[data-testid="property-map"]');
    expect(map.mapMarkers).toHaveLength(1);
    expect(map.mapMarkers[0].location).toEqual({
      Latitude: 52.52,
      Longitude: 13.405
    });
  });

  it("credits OpenStreetMap for the location data under the map", () => {
    const el = mount({
      latitude: 52.52,
      longitude: 13.405,
      title: "Nice Loft",
      addressText: "Berlin"
    });

    const attribution = el.shadowRoot.querySelector(".estate-map__attribution");
    expect(attribution.textContent.replace(/\s+/g, " ").trim()).toBe(
      "Location data © OpenStreetMap contributors"
    );
    expect(attribution.querySelector("a").getAttribute("href")).toBe(
      "https://www.openstreetmap.org/copyright"
    );
  });
});
