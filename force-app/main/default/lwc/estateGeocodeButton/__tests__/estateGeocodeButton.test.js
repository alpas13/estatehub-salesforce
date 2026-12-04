import { createElement } from "@lwc/engine-dom";
import EstateGeocodeButton from "c/estateGeocodeButton";
import geocode from "@salesforce/apex/GeocodePropertyAction.geocode";

jest.mock(
  "@salesforce/apex/GeocodePropertyAction.geocode",
  () => ({ default: jest.fn() }),
  { virtual: true }
);
// Own stubs keep the assertions independent of the platform event names.
jest.mock(
  "lightning/platformShowToastEvent",
  () => ({
    ShowToastEvent: class extends CustomEvent {
      constructor(detail) {
        super("toast", { detail });
      }
    }
  }),
  { virtual: true }
);
jest.mock(
  "lightning/actions",
  () => ({
    CloseActionScreenEvent: class extends CustomEvent {
      constructor() {
        super("closeaction");
      }
    }
  }),
  { virtual: true }
);

// Ten chained microtask turns: enough for the await/catch/finally chain and the re-render
const flushPromises = () =>
  Array.from({ length: 10 }).reduce(
    (chain) => chain.then(() => undefined),
    Promise.resolve()
  );

function mount() {
  const el = createElement("c-estate-geocode-button", {
    is: EstateGeocodeButton
  });
  el.recordId = "a01000000000001AAA";
  const toast = jest.fn();
  const close = jest.fn();
  el.addEventListener("toast", toast);
  el.addEventListener("closeaction", close);
  document.body.appendChild(el);
  return { el, toast, close };
}

function click(el) {
  el.shadowRoot
    .querySelector('[data-testid="geocode-btn"]')
    .dispatchEvent(new CustomEvent("click"));
}

describe("c-estate-geocode-button", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("geocodes the current record, reports success and closes the action", async () => {
    geocode.mockResolvedValue(true);
    const { el, toast, close } = mount();

    click(el);
    await flushPromises();

    expect(geocode).toHaveBeenCalledWith({ recordId: "a01000000000001AAA" });
    expect(toast.mock.calls[0][0].detail).toMatchObject({
      variant: "success",
      message: "Coordinates updated"
    });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("says the address was skipped when nothing changed", async () => {
    geocode.mockResolvedValue(false);
    const { el, toast } = mount();

    click(el);
    await flushPromises();

    expect(toast.mock.calls[0][0].detail.message).toBe(
      "Skipped — address unchanged"
    );
  });

  it("shows the server message on failure and still closes the action", async () => {
    geocode.mockRejectedValue({ body: { message: "Address not found" } });
    const { el, toast, close } = mount();

    click(el);
    await flushPromises();

    expect(toast.mock.calls[0][0].detail).toMatchObject({
      variant: "error",
      message: "Address not found"
    });
    expect(close).toHaveBeenCalledTimes(1);
  });
});
