import { createElement } from "@lwc/engine-dom";
import EstateFavoriteButton from "c/estateFavoriteButton";
import toggle from "@salesforce/apex/FavoriteController.toggle";
import { publish } from "lightning/messageService";

jest.mock(
  "@salesforce/apex/FavoriteController.toggle",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

const PROPERTY_ID = "a01xx0000000001";

function mount(initialState = false) {
  const el = createElement("c-estate-favorite-button", {
    is: EstateFavoriteButton
  });
  el.propertyId = PROPERTY_ID;
  el.initialState = initialState;
  document.body.appendChild(el);
  return el;
}

function button(el) {
  return el.shadowRoot.querySelector('[data-testid="favorite-btn"]');
}

// The Apex promise and the LWC re-render settle on different ticks.
async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

describe("c-estate-favorite-button", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("flips aria-pressed and publishes the authoritative total on success", async () => {
    toggle.mockResolvedValue({ isFavorite: true, favoritesCount: 1 });
    const el = mount();

    button(el).click();
    await flush();

    expect(button(el).getAttribute("aria-pressed")).toBe("true");
    expect(publish.mock.calls[0][2]).toEqual({ delta: 1, total: 1 });
  });

  it("rolls back aria-pressed and publishes nothing when the server fails", async () => {
    toggle.mockRejectedValue(new Error("server"));
    const el = mount();

    button(el).click();
    await flush();

    expect(button(el).getAttribute("aria-pressed")).toBe("false");
    expect(publish).not.toHaveBeenCalled();
  });

  it("obeys the server when it disagrees with the optimistic guess", async () => {
    // Local state says "not a favorite", but the record already exists,
    // so the server removes it and reports isFavorite: false.
    toggle.mockResolvedValue({ isFavorite: false, favoritesCount: 2 });
    const el = mount(false);

    button(el).click();
    await flush();

    expect(button(el).getAttribute("aria-pressed")).toBe("false");
    expect(publish.mock.calls[0][2]).toEqual({ delta: -1, total: 2 });
  });

  it("ignores a second click while the first call is in flight", async () => {
    toggle.mockResolvedValue({ isFavorite: true, favoritesCount: 1 });
    const el = mount();

    button(el).click();
    button(el).click();
    await flush();

    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it("announces the action through aria-label", async () => {
    toggle.mockResolvedValue({ isFavorite: true, favoritesCount: 1 });
    const el = mount();

    expect(button(el).getAttribute("aria-label")).toBe("Add favorite");

    button(el).click();
    await flush();

    expect(button(el).getAttribute("aria-label")).toBe("Remove favorite");
  });

  it("notifies the host with the toggled state", async () => {
    toggle.mockResolvedValue({ isFavorite: true, favoritesCount: 1 });
    const el = mount();
    const handler = jest.fn();
    el.addEventListener("favoritetoggle", handler);

    button(el).click();
    await flush();

    expect(handler.mock.calls[0][0].detail).toEqual({
      propertyId: PROPERTY_ID,
      isFavorite: true
    });
  });

  it("uses its visible text as the name in the text variant", async () => {
    const el = createElement("c-estate-favorite-button", {
      is: EstateFavoriteButton
    });
    el.propertyId = PROPERTY_ID;
    el.variant = "text";
    document.body.appendChild(el);

    expect(button(el).textContent.trim()).toBe("Add to favorites");
    expect(button(el).getAttribute("aria-label")).toBeNull();

    toggle.mockResolvedValue({ isFavorite: true, favoritesCount: 1 });
    button(el).click();
    await flush();

    expect(button(el).textContent.trim()).toBe("Saved");
  });
});
