import { createElement } from "@lwc/engine-dom";
import EstatePropertyAssistant from "c/estatePropertyAssistant";
import suggest from "@salesforce/apex/PropertyAssistantController.suggest";

jest.mock(
  "@salesforce/apex/PropertyAssistantController.suggest",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

const RESULT = {
  criteria: {
    propertyType: "Apartment",
    dealType: "Sale",
    city: "Berlin",
    minBedrooms: 2
  },
  matches: [
    { id: "1", slug: "a", title: "A", price: 100000, city: "Berlin" },
    { id: "2", slug: "b", title: "B", price: 200000, city: "Berlin" }
  ],
  message: "Found 2 properties that fit your request."
};

function mount(props = {}) {
  const el = createElement("c-estate-property-assistant", {
    is: EstatePropertyAssistant
  });
  Object.assign(el, props);
  document.body.appendChild(el);
  return el;
}

async function flush() {
  await Promise.resolve(); // the Apex promise settles
  await Promise.resolve(); // LWC re-renders
}

async function ask(el, text) {
  const input = el.shadowRoot.querySelector('[data-testid="assistant-input"]');
  input.value = text;
  input.dispatchEvent(new CustomEvent("input"));
  await flush(); // the send button becomes enabled
  el.shadowRoot.querySelector('[data-testid="assistant-send"]').click();
}

describe("c-estate-property-assistant", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it("renders suggested cards and emits applysuggested on success", async () => {
    suggest.mockResolvedValue(RESULT);
    const el = mount();
    const handler = jest.fn();
    el.addEventListener("applysuggested", handler);

    await ask(el, "  2-bed in Berlin  ");
    await flush();

    expect(suggest).toHaveBeenCalledWith({ query: "2-bed in Berlin" });
    expect(
      el.shadowRoot.querySelectorAll("c-estate-property-card")
    ).toHaveLength(2);
    expect(handler.mock.calls[0][0].detail.filters.city).toBe("Berlin");
    expect(
      el.shadowRoot.querySelector('[data-testid="assistant-result"]')
        .textContent
    ).toContain("Found 2");
    expect(
      el.shadowRoot.querySelector(".estate-assistant__filters").textContent
    ).toContain("Apartment");
  });

  it("shows a busy state while waiting for the answer", async () => {
    suggest.mockReturnValue(new Promise(() => {})); // never settles
    const el = mount();

    await ask(el, "anything");
    await flush();

    const chat = el.shadowRoot.querySelector(".estate-assistant__chat");
    expect(chat.getAttribute("aria-busy")).toBe("true");
    expect(
      el.shadowRoot.querySelector('[data-testid="assistant-send"]').disabled
    ).toBe(true);
  });

  it("shows a friendly error without server details on rejection", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    suggest.mockRejectedValue({
      body: { message: "System.CalloutException: internal details" }
    });
    const el = mount();

    await ask(el, "anything");
    await flush();

    const text = el.shadowRoot.querySelector(
      ".estate-assistant__bubble--error"
    ).textContent;
    expect(text).toContain("unavailable right now");
    expect(text).not.toContain("CalloutException");
  });

  it("shows the license note in agentforce mode without calling Apex", async () => {
    const el = mount({ mode: "agentforce" });

    await ask(el, "anything");
    await flush();

    expect(el.shadowRoot.querySelector('[role="note"]')).not.toBeNull();
    expect(suggest).not.toHaveBeenCalled();
  });
});
