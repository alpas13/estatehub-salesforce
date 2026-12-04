import { createElement } from "@lwc/engine-dom";
import EstateGuideList from "c/estateGuideList";
import getGuides from "@salesforce/apex/ManagedContentController.getGuides";

jest.mock(
  "@salesforce/apex/ManagedContentController.getGuides",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

const GUIDES = [
  {
    title: "A",
    slug: "a",
    excerpt: "First",
    coverUrl: "/a.jpg",
    publishDate: "2026-01-01"
  },
  {
    title: "B",
    slug: "b",
    excerpt: "Second",
    coverUrl: null,
    publishDate: "2026-02-01"
  }
];

function mount() {
  const el = createElement("c-estate-guide-list", { is: EstateGuideList });
  el.channelId = "0ap000000000000AAA";
  document.body.appendChild(el);
  return el;
}

describe("c-estate-guide-list", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("renders a card per guide", async () => {
    const el = mount();
    getGuides.emit(GUIDES);
    await Promise.resolve();
    expect(
      el.shadowRoot.querySelectorAll('[data-testid="guide-card"]').length
    ).toBe(2);
  });

  it("links each card to its guide route", async () => {
    const el = mount();
    getGuides.emit(GUIDES);
    await Promise.resolve();
    const card = el.shadowRoot.querySelector('[data-testid="guide-card"]');
    expect(card.getAttribute("href")).toBe("estatehub/guides/a");
  });

  it("shows a placeholder instead of a missing cover", async () => {
    const el = mount();
    getGuides.emit(GUIDES);
    await Promise.resolve();
    expect(
      el.shadowRoot.querySelectorAll('[data-testid="guide-cover-placeholder"]')
        .length
    ).toBe(1);
  });

  it("shows empty state when there are no guides", async () => {
    const el = mount();
    getGuides.emit([]);
    await Promise.resolve();
    expect(
      el.shadowRoot.querySelector('[data-testid="guides-empty"]')
    ).not.toBeNull();
  });

  it("shows error panel on wire error", async () => {
    const el = mount();
    getGuides.error();
    await Promise.resolve();
    expect(
      el.shadowRoot.querySelector('[data-testid="guides-error"]')
    ).not.toBeNull();
  });

  it("dispatches select with the clicked slug", async () => {
    const el = mount();
    getGuides.emit(GUIDES);
    await Promise.resolve();
    const handler = jest.fn();
    el.addEventListener("select", handler);
    el.shadowRoot.querySelector('[data-testid="guide-card"]').click();
    expect(handler).toHaveBeenCalled();
    expect(handler.mock.calls[0][0].detail.slug).toBe("a");
  });

  it("requests guides even when no channel is configured", async () => {
    const el = createElement("c-estate-guide-list", { is: EstateGuideList });
    document.body.appendChild(el);
    await Promise.resolve();
    expect(getGuides.getLastConfig()).toEqual({ channelId: "", pageSize: 9 });
  });

  it("uses h1 for the section and h2 for the cards by default", async () => {
    const el = mount();
    getGuides.emit(GUIDES);
    await Promise.resolve();
    expect(el.shadowRoot.querySelector(".estate-guides__title").tagName).toBe(
      "H1"
    );
    expect(
      el.shadowRoot.querySelector(".estate-guide-card__title").tagName
    ).toBe("H2");
  });

  it("steps every heading down one level for a teaser", async () => {
    const el = mount();
    el.headingLevel = "2";
    getGuides.emit(GUIDES);
    await Promise.resolve();
    expect(el.shadowRoot.querySelector(".estate-guides__title").tagName).toBe(
      "H2"
    );
    expect(
      el.shadowRoot.querySelector(".estate-guide-card__title").tagName
    ).toBe("H3");
  });

  it("links to all guides only when asked", async () => {
    const el = mount();
    getGuides.emit(GUIDES);
    await Promise.resolve();
    expect(
      el.shadowRoot.querySelector('[data-testid="guides-all"]')
    ).toBeNull();

    el.showAllLink = true;
    await Promise.resolve();
    const link = el.shadowRoot.querySelector('[data-testid="guides-all"]');
    expect(link.textContent).toBe("All guides →");
    expect(link.getAttribute("href")).toBe("estatehub/guides");
  });
});
