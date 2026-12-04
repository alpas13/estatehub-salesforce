import { createElement } from "@lwc/engine-dom";
import EstateViewingRequestForm from "c/estateViewingRequestForm";
import createRequest from "@salesforce/apex/ViewingRequestController.createRequest";

// createRequest is called imperatively (not @wire), so a resolved jest.fn is enough
jest.mock(
  "@salesforce/apex/ViewingRequestController.createRequest",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

function mount() {
  const element = createElement("c-estate-viewing-request-form", {
    is: EstateViewingRequestForm
  });
  element.propertyId = "a00000000000001";
  document.body.appendChild(element);
  return element;
}

function setField(element, testId, value) {
  const field = element.shadowRoot.querySelector(`[data-testid="${testId}"]`);
  field.value = value;
  field.dispatchEvent(new CustomEvent("change"));
}

function fillRequired(element) {
  setField(element, "vf-firstname", "Ada");
  setField(element, "vf-lastname", "Lovelace");
  setField(element, "vf-email", "ada@example.com");
}

function submit(element) {
  element.shadowRoot.querySelector('[data-testid="vf-submit"]').click();
}

describe("c-estate-viewing-request-form", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("does not call the server while required fields are empty", async () => {
    const element = mount();

    submit(element);
    await Promise.resolve();

    expect(createRequest).not.toHaveBeenCalled();
    expect(
      element.shadowRoot.querySelector('[data-testid="vf-summary"]')
    ).not.toBeNull();
  });

  it("reports an invalid email without reaching the server", async () => {
    const element = mount();
    setField(element, "vf-firstname", "Ada");
    setField(element, "vf-lastname", "Lovelace");
    setField(element, "vf-email", "ada@example");

    submit(element);
    await Promise.resolve();

    expect(createRequest).not.toHaveBeenCalled();
    expect(
      element.shadowRoot.querySelector('[data-testid="vf-email-err"]')
        .textContent
    ).toMatch(/valid email/i);
  });

  it("dispatches submitted and blocks the button after a successful send", async () => {
    createRequest.mockResolvedValue({ requestName: "VR-0007" });
    const element = mount();
    const handler = jest.fn();
    element.addEventListener("submitted", handler);
    fillRequired(element);

    submit(element);
    await Promise.resolve();
    await Promise.resolve();

    expect(createRequest).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].detail.requestName).toBe("VR-0007");
    expect(
      element.shadowRoot.querySelector('[data-testid="vf-submit"]').disabled
    ).toBe(true);
  });

  it("leaves the trap decision to the server instead of checking it locally", async () => {
    createRequest.mockResolvedValue({ requestName: "VR-RECEIVED" });
    const element = mount();
    fillRequired(element);
    setField(element, "vf-hp", "Acme Ltd");

    submit(element);
    await Promise.resolve();
    await Promise.resolve();

    expect(createRequest).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(createRequest.mock.calls[0][0].payloadJson);
    expect(sent.honeypot).toBe("Acme Ltd");
  });

  // Every code the server can return has to reach the visitor as readable
  // text — including one this build has never heard of.
  it.each([
    ["DUPLICATE", /already sent/i],
    ["RATE_LIMITED", /too many/i],
    ["MISSING_NAME", /first and last name/i],
    ["INVALID_EMAIL", /valid email/i],
    ["INVALID_REQUEST", /reload the page/i],
    ["SERVER_ERROR", /went wrong/i],
    ["A_CODE_THIS_BUILD_DOES_NOT_KNOW", /went wrong/i]
  ])(
    "turns the %s rejection into a readable message",
    async (errorCode, expected) => {
      createRequest.mockResolvedValue({ errorCode });
      const element = mount();
      fillRequired(element);

      submit(element);
      await Promise.resolve();
      await Promise.resolve();

      expect(
        element.shadowRoot.querySelector('[data-testid="vf-summary"]')
          .textContent
      ).toMatch(expected);
    }
  );

  it("emits cancel without contacting the server", async () => {
    const element = mount();
    const handler = jest.fn();
    element.addEventListener("cancel", handler);

    element.shadowRoot.querySelector('[data-testid="vf-cancel"]').click();
    await Promise.resolve();

    expect(handler).toHaveBeenCalledTimes(1);
    expect(createRequest).not.toHaveBeenCalled();
  });
});
