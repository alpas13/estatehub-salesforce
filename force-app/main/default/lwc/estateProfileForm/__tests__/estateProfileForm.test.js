import { createElement } from "@lwc/engine-dom";
import EstateProfileForm from "c/estateProfileForm";
import getMyContactId from "@salesforce/apex/PortalController.getMyContactId";
import { getRecord, updateRecord } from "lightning/uiRecordApi";

jest.mock(
  "@salesforce/apex/PortalController.getMyContactId",
  () => {
    const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
    return { default: createApexTestWireAdapter(jest.fn()) };
  },
  { virtual: true }
);

jest.mock("lightning/uiRecordApi", () => {
  const {
    createLdsTestWireAdapter
  } = require("@salesforce/wire-service-jest-util");
  return {
    getRecord: createLdsTestWireAdapter(jest.fn()),
    updateRecord: jest.fn()
  };
});

const CONTACT_ID = "003000000000001AAA";
const RECORD = {
  fields: {
    FirstName: { value: "Max" },
    LastName: { value: "Mustermann" },
    Email: { value: "max@example.com" },
    Phone: { value: null }
  }
};

// A few microtask turns: wire emit → re-render, and updateRecord → then/catch → finally → re-render
const tick = () => undefined;
const flush = () =>
  Promise.resolve().then(tick).then(tick).then(tick).then(tick).then(tick);

async function mountLoaded() {
  const element = createElement("c-estate-profile-form", {
    is: EstateProfileForm
  });
  document.body.appendChild(element);
  getMyContactId.emit(CONTACT_ID);
  await flush();
  getRecord.emit(RECORD);
  await flush();
  return element;
}

const byTestId = (el, id) =>
  el.shadowRoot.querySelector(`[data-testid="${id}"]`);

function type(input, value) {
  input.value = value;
  input.dispatchEvent(new CustomEvent("change"));
}

function submit(element) {
  byTestId(element, "profile-form").dispatchEvent(
    new CustomEvent("submit", { cancelable: true })
  );
}

describe("c-estate-profile-form", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("fills the fields from the contact and shows the email as read-only text", async () => {
    const element = await mountLoaded();

    expect(byTestId(element, "profile-first-name").value).toBe("Max");
    expect(byTestId(element, "profile-last-name").value).toBe("Mustermann");
    expect(byTestId(element, "profile-phone").value).toBe("");
    expect(byTestId(element, "profile-email").textContent).toBe(
      "max@example.com"
    );
    expect(byTestId(element, "profile-email").tagName).toBe("OUTPUT");
  });

  it("does not save without a last name", async () => {
    const element = await mountLoaded();
    type(byTestId(element, "profile-last-name"), "  ");
    submit(element);
    await flush();

    expect(updateRecord).not.toHaveBeenCalled();
    expect(
      element.shadowRoot.querySelector(".estate-profile__error").textContent
    ).toBe("Enter your last name.");
  });

  it("saves the editable fields and confirms", async () => {
    updateRecord.mockResolvedValue({});
    const element = await mountLoaded();
    type(byTestId(element, "profile-phone"), " +49 40 123 ");
    submit(element);
    await flush();

    expect(updateRecord).toHaveBeenCalledWith({
      fields: {
        Id: CONTACT_ID,
        FirstName: "Max",
        LastName: "Mustermann",
        Phone: "+49 40 123"
      }
    });
    expect(byTestId(element, "profile-saved").textContent.trim()).toBe(
      "Profile saved."
    );
  });

  it("shows a friendly error when the save fails", async () => {
    updateRecord.mockRejectedValue(
      new Error("FIELD_CUSTOM_VALIDATION_EXCEPTION")
    );
    const element = await mountLoaded();
    submit(element);
    await flush();

    expect(byTestId(element, "profile-error").textContent).toBe(
      "Could not save your profile. Please try again."
    );
    expect(byTestId(element, "profile-saved")).toBeNull();
  });
});
