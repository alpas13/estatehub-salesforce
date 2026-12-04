import { createElement } from "@lwc/engine-dom";
import EstateOfferForm from "c/estateOfferForm";
import createOffer from "@salesforce/apex/OfferController.createOffer";

// createOffer is called imperatively (not @wire), so a resolved jest.fn is enough
jest.mock(
  "@salesforce/apex/OfferController.createOffer",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

function mount() {
  const element = createElement("c-estate-offer-form", { is: EstateOfferForm });
  element.propertyId = "a03000000000001";
  element.contactId = "003000000000001";
  document.body.appendChild(element);
  return element;
}

function setValue(element, testId, value) {
  const field = element.shadowRoot.querySelector(`[data-testid="${testId}"]`);
  field.value = value;
  field.dispatchEvent(new CustomEvent("change"));
}

function submit(element) {
  element.shadowRoot.querySelector('[data-testid="offer-submit"]').click();
}

// The Apex promise and the LWC rerender settle on different ticks.
async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

describe("c-estate-offer-form", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("does not reach the server while the amount is empty", async () => {
    const element = mount();

    submit(element);
    await flush();

    expect(createOffer).not.toHaveBeenCalled();
    expect(
      element.shadowRoot.querySelector(".estate-oform__error")
    ).not.toBeNull();
  });

  it("rejects a non-positive amount without reaching the server", async () => {
    const element = mount();

    setValue(element, "offer-amount", "0");
    submit(element);
    await flush();

    expect(createOffer).not.toHaveBeenCalled();
  });

  it("submits the typed amount and message", async () => {
    createOffer.mockResolvedValue({ offerName: "OF-0007" });
    const element = mount();

    setValue(element, "offer-amount", "250000");
    setValue(element, "offer-message", "Interested");
    submit(element);
    await flush();

    expect(createOffer).toHaveBeenCalledWith({
      propertyId: "a03000000000001",
      amount: 250000,
      message: "Interested"
    });
  });

  it("replaces the fields with a confirmation carrying the offer name", async () => {
    createOffer.mockResolvedValue({ offerName: "OF-0007" });
    const element = mount();

    setValue(element, "offer-amount", "250000");
    submit(element);
    await flush();

    const panel = element.shadowRoot.querySelector(
      '[data-testid="offer-confirmation"]'
    );
    expect(panel).not.toBeNull();
    expect(panel.textContent).toContain("OF-0007");
    expect(
      element.shadowRoot.querySelector('[data-testid="offer-amount"]')
    ).toBeNull();
  });

  it("emits submitted with the offer name", async () => {
    createOffer.mockResolvedValue({ offerName: "OF-0007" });
    const element = mount();
    const handler = jest.fn();
    element.addEventListener("submitted", handler);

    setValue(element, "offer-amount", "250000");
    submit(element);
    await flush();

    expect(handler).toHaveBeenCalled();
    expect(handler.mock.calls[0][0].detail).toEqual({ offerName: "OF-0007" });
  });

  it("keeps the fields and reports the failure when the server refuses", async () => {
    createOffer.mockRejectedValue({ body: { message: "refused" } });
    const element = mount();

    setValue(element, "offer-amount", "250000");
    submit(element);
    await flush();

    expect(
      element.shadowRoot.querySelector('[data-testid="of-summary"]')
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="offer-confirmation"]')
    ).toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="offer-amount"]')
    ).not.toBeNull();
  });

  it("offers a sign-in prompt instead of the fields without a contact", () => {
    const element = createElement("c-estate-offer-form", {
      is: EstateOfferForm
    });
    element.propertyId = "a03000000000001";
    document.body.appendChild(element);

    expect(
      element.shadowRoot.querySelector('[data-testid="offer-gate"]')
    ).not.toBeNull();
    expect(
      element.shadowRoot.querySelector('[data-testid="offer-amount"]')
    ).toBeNull();
  });
});
