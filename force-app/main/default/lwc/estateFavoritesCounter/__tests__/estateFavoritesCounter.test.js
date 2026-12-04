import { createElement } from "@lwc/engine-dom";
import EstateFavoritesCounter from "c/estateFavoritesCounter";
import { subscribe, unsubscribe } from "lightning/messageService";
import { refreshApex } from "@salesforce/apex";
import getCount from "@salesforce/apex/FavoriteController.getCount";

jest.mock(
  "@salesforce/apex/FavoriteController.getCount",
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
  const element = createElement("c-estate-favorites-counter", {
    is: EstateFavoritesCounter
  });
  document.body.appendChild(element);
  return element;
}

const root = (el) =>
  el.shadowRoot.querySelector('[data-testid="favorites-counter"]');
const badge = (el) =>
  el.shadowRoot.querySelector('[data-testid="favorites-badge"]');
const srText = (el) =>
  el.shadowRoot.querySelector(".estate-counter__sr").textContent;

// The registered LMS handler, as the component passed it to subscribe().
const handler = () => subscribe.mock.calls[0][2];

describe("c-estate-favorites-counter", () => {
  beforeEach(() => {
    // The preset stub returns undefined; a real subscribe() returns a handle.
    subscribe.mockReturnValue({ id: "test-subscription" });
  });
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("hides the badge when the count is zero", async () => {
    const el = mount();
    getCount.emit(0);
    await Promise.resolve();

    expect(badge(el)).toBeNull();
    expect(root(el)).not.toBeNull();
  });

  it("renders the badge from the authoritative total", async () => {
    const el = mount();
    getCount.emit(0);
    await Promise.resolve();

    handler()({ delta: 1, total: 2 });
    await Promise.resolve();

    expect(badge(el).textContent).toBe("2");
  });

  it("falls back to delta when total is absent", async () => {
    const el = mount();
    getCount.emit(3);
    await Promise.resolve();

    handler()({ delta: -1 });
    await Promise.resolve();

    expect(badge(el).textContent).toBe("2");
  });

  it("keeps the count when the message carries neither field", async () => {
    const el = mount();
    getCount.emit(1);
    await Promise.resolve();

    handler()({});
    await Promise.resolve();

    expect(badge(el).textContent).toBe("1");
  });

  it("keeps the live region mounted so the first change is announced", async () => {
    const el = mount();
    getCount.emit(0);
    await Promise.resolve();

    // The region exists while the badge does not — that is the point.
    expect(root(el).getAttribute("href")).toMatch(/\/portal\/favorites$/);
    expect(
      el.shadowRoot.querySelector(".estate-counter__sr").getAttribute("role")
    ).toBe("status");

    handler()({ delta: 1, total: 1 });
    await Promise.resolve();

    expect(srText(el)).toBe("Favorites, 1 saved");
  });

  it("unsubscribes when removed from the DOM", () => {
    const el = mount();
    document.body.removeChild(el);

    expect(unsubscribe).toHaveBeenCalledWith({ id: "test-subscription" });
  });

  it("confirms the cached count with the server exactly once", async () => {
    mount();
    getCount.emit(0);
    await Promise.resolve();

    expect(refreshApex).toHaveBeenCalledTimes(1);

    getCount.emit(1);
    await Promise.resolve();

    expect(refreshApex).toHaveBeenCalledTimes(1);
  });
});
