import { createElement } from "@lwc/engine-dom";
import EstatePropertyGallery from "c/estatePropertyGallery";
import getImages from "@salesforce/apex/PropertyImageController.getImages";

jest.mock(
  "@salesforce/apex/PropertyImageController.getImages",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

const IMAGES = [
  { id: "i1", assetKey: "https://x/1.jpg", altText: "one" },
  { id: "i2", assetKey: "https://x/2.jpg", altText: "two" },
  { id: "i3", assetKey: "https://x/3.jpg", altText: "three" }
];

let observerCallback;

beforeEach(() => {
  observerCallback = undefined;
  global.IntersectionObserver = jest.fn((callback) => {
    observerCallback = callback;
    return { observe: jest.fn(), disconnect: jest.fn() };
  });
});

function mount() {
  const element = createElement("c-estate-property-gallery", {
    is: EstatePropertyGallery
  });
  element.propertyId = "p1";
  document.body.appendChild(element);
  return element;
}

describe("c-estate-property-gallery", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    delete global.IntersectionObserver;
  });

  it("renders one thumbnail per image", async () => {
    const element = mount();
    getImages.emit(IMAGES);
    await Promise.resolve();

    const thumbs = element.shadowRoot.querySelectorAll(
      '[data-testid="gallery-thumb"]'
    );
    expect(thumbs.length).toBe(3);
  });

  it("advances the active slide on next", async () => {
    const element = mount();
    getImages.emit(IMAGES);
    await Promise.resolve();

    element.shadowRoot.querySelector('[data-testid="gallery-next"]').click();
    await Promise.resolve();

    const counter = element.shadowRoot.querySelector(
      ".estate-gallery__counter"
    );
    expect(counter.textContent).toBe("2 of 3");
  });

  it("replaces a photo that fails to load with the placeholder, in the stage and the thumbnail", async () => {
    const element = mount();
    getImages.emit(IMAGES);
    await Promise.resolve();

    const first = element.shadowRoot.querySelector(".estate-gallery__image");
    first.dispatchEvent(new CustomEvent("error"));
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelectorAll(".estate-gallery__image").length
    ).toBe(IMAGES.length - 1);
    expect(
      element.shadowRoot.querySelectorAll(".estate-gallery__thumb-image").length
    ).toBe(IMAGES.length - 1);
  });

  it("places the prev/next controls over the stage", async () => {
    const element = mount();
    getImages.emit(IMAGES);
    await Promise.resolve();

    const stage = element.shadowRoot.querySelector(".estate-gallery__stage");
    expect(stage.querySelector('[data-testid="gallery-prev"]')).not.toBeNull();
    expect(stage.querySelector('[data-testid="gallery-next"]')).not.toBeNull();
  });

  it("shows one dot per photo and moves the active dot on next", async () => {
    const element = mount();
    getImages.emit(IMAGES);
    await Promise.resolve();

    const dots = () =>
      element.shadowRoot.querySelectorAll(".estate-gallery__dot");
    expect(dots().length).toBe(3);

    element.shadowRoot.querySelector('[data-testid="gallery-next"]').click();
    await Promise.resolve();

    expect(dots()[1].classList.contains("estate-gallery__dot_active")).toBe(
      true
    );
    expect(dots()[0].classList.contains("estate-gallery__dot_active")).toBe(
      false
    );
  });

  it("keeps every photo in the swipe track and hides inactive ones from assistive tech", async () => {
    const element = mount();
    getImages.emit(IMAGES);
    await Promise.resolve();

    const track = element.shadowRoot.querySelector(".estate-gallery__track");
    const panels = track.querySelectorAll(".estate-gallery__panel");
    expect(panels.length).toBe(3);
    panels.forEach((panel) => expect(panel.hidden).toBe(false));
    expect(
      [...panels].map((panel) => panel.getAttribute("aria-hidden"))
    ).toEqual([null, "true", "true"]);
  });

  it("follows a swipe: the photo in view becomes the active slide", async () => {
    const element = mount();
    getImages.emit(IMAGES);
    await Promise.resolve();

    const panels = element.shadowRoot.querySelectorAll(
      ".estate-gallery__panel"
    );
    observerCallback([{ isIntersecting: true, target: panels[2] }]);
    await Promise.resolve();

    const counter = element.shadowRoot.querySelector(
      ".estate-gallery__counter"
    );
    expect(counter.textContent).toBe("3 of 3");
  });

  it("fades the edge of the thumbnail row where more thumbnails are hidden", async () => {
    const element = mount();
    getImages.emit(IMAGES);
    await Promise.resolve();

    const row = element.shadowRoot.querySelector(".estate-gallery__thumbs");
    Object.defineProperty(row, "clientWidth", {
      value: 200,
      configurable: true
    });
    Object.defineProperty(row, "scrollWidth", {
      value: 500,
      configurable: true
    });
    Object.defineProperty(row, "scrollLeft", {
      value: 0,
      writable: true,
      configurable: true
    });

    row.dispatchEvent(new CustomEvent("scroll"));
    await Promise.resolve();
    expect(row.classList.contains("estate-gallery__thumbs_fade-end")).toBe(
      true
    );
    expect(row.classList.contains("estate-gallery__thumbs_fade-start")).toBe(
      false
    );

    row.scrollLeft = 300;
    row.dispatchEvent(new CustomEvent("scroll"));
    await Promise.resolve();
    expect(row.classList.contains("estate-gallery__thumbs_fade-start")).toBe(
      true
    );
    expect(row.classList.contains("estate-gallery__thumbs_fade-end")).toBe(
      false
    );
  });

  it("scrolls the thumbnail row so the active thumbnail stays visible", async () => {
    const element = mount();
    getImages.emit(IMAGES);
    await Promise.resolve();

    const row = element.shadowRoot.querySelector(".estate-gallery__thumbs");
    Object.defineProperty(row, "scrollLeft", {
      value: 0,
      writable: true,
      configurable: true
    });
    row.getBoundingClientRect = () => ({ left: 0, right: 200 });
    const thumbs = element.shadowRoot.querySelectorAll(
      '[data-testid="gallery-thumb"]'
    );
    thumbs[2].getBoundingClientRect = () => ({ left: 240, right: 350 });

    // From the first photo, "previous" wraps to the last one
    element.shadowRoot.querySelector('[data-testid="gallery-prev"]').click();

    expect(row.scrollLeft).toBe(150);
  });
});
