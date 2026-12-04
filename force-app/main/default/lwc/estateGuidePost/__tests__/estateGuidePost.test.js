import { createElement } from "@lwc/engine-dom";
import EstateGuidePost from "c/estateGuidePost";
import getGuideBySlug from "@salesforce/apex/ManagedContentController.getGuideBySlug";

jest.mock(
  "@salesforce/apex/ManagedContentController.getGuideBySlug",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

const GUIDE = {
  title: "How to buy",
  bodyRichText: "<p>Body</p>",
  coverUrl: null,
  publishDate: "2026-01-15",
  readingTime: 5
};

function mount() {
  const el = createElement("c-estate-guide-post", { is: EstateGuidePost });
  el.slug = "buying-first-home";
  document.body.appendChild(el);
  return el;
}

describe("c-estate-guide-post", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("renders the article when the slug resolves", async () => {
    const el = mount();
    getGuideBySlug.emit(GUIDE);
    await Promise.resolve();
    expect(
      el.shadowRoot.querySelector('[data-testid="guide-post"]')
    ).not.toBeNull();
    expect(el.shadowRoot.querySelector(".estate-post__title").textContent).toBe(
      "How to buy"
    );
    expect(
      el.shadowRoot.querySelector('[data-testid="guide-meta"]').textContent
    ).toBe("15 Jan 2026 · 5 min read");
    expect(el.shadowRoot.querySelector("c-estate-rich-text").value).toBe(
      "<p>Body</p>"
    );
  });

  it("shows not-found when the slug is unknown", async () => {
    const el = mount();
    getGuideBySlug.emit(null);
    await Promise.resolve();
    expect(
      el.shadowRoot.querySelector('[data-testid="guide-404"]')
    ).not.toBeNull();
    expect(
      el.shadowRoot.querySelector('[data-testid="guide-post"]')
    ).toBeNull();
  });

  it("shows the error panel on a server error, not the not-found page", async () => {
    const el = mount();
    getGuideBySlug.error();
    await Promise.resolve();
    expect(
      el.shadowRoot.querySelector('[data-testid="guide-error"]')
    ).not.toBeNull();
    expect(el.shadowRoot.querySelector('[data-testid="guide-404"]')).toBeNull();
  });

  it("links back to the guide list under the site root", async () => {
    const el = mount();
    getGuideBySlug.emit(null);
    await Promise.resolve();
    expect(
      el.shadowRoot.querySelector(".estate-post__back").getAttribute("href")
    ).toBe("estatehub/guides");
  });
});
