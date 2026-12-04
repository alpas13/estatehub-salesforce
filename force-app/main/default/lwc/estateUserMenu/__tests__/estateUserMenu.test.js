import { createElement } from "@lwc/engine-dom";
import { getRecord } from "lightning/uiRecordApi";
import EstateUserMenu from "c/estateUserMenu";

const USER_RECORD = {
  fields: {
    FirstName: { value: "Anna" },
    Name: { value: "Anna Example" }
  }
};

describe("c-estate-user-menu", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  function mount() {
    const element = createElement("c-estate-user-menu", { is: EstateUserMenu });
    document.body.appendChild(element);
    return element;
  }

  const toggleOf = (element) =>
    element.shadowRoot.querySelector('[data-testid="user-menu"]');
  const panelOf = (element) =>
    element.shadowRoot.querySelector(".estate-user__panel");

  it("shows the first name and its initial once the record arrives", async () => {
    const element = mount();
    getRecord.emit(USER_RECORD);
    await Promise.resolve();

    const name = element.shadowRoot.querySelector(".estate-user__name");
    const avatar = element.shadowRoot.querySelector(".estate-user__avatar");
    expect(name.textContent).toBe("Anna");
    expect(avatar.textContent).toBe("A");
    expect(avatar.getAttribute("aria-hidden")).toBe("true");
  });

  it("falls back to the full name when the first name is empty", async () => {
    const element = mount();
    getRecord.emit({
      fields: { FirstName: { value: null }, Name: { value: "Example" } }
    });
    await Promise.resolve();

    expect(
      element.shadowRoot.querySelector(".estate-user__name").textContent
    ).toBe("Example");
  });

  it("is a collapsed disclosure button", () => {
    const element = mount();
    expect(toggleOf(element).tagName).toBe("BUTTON");
    expect(toggleOf(element).getAttribute("aria-expanded")).toBe("false");
    expect(panelOf(element).hidden).toBe(true);
  });

  it("opens the account links with log out at the end", async () => {
    const element = mount();
    toggleOf(element).click();
    await Promise.resolve();

    expect(toggleOf(element).getAttribute("aria-expanded")).toBe("true");
    expect(panelOf(element).hidden).toBe(false);
    const links = [...panelOf(element).querySelectorAll("a")];
    expect(links.map((a) => a.textContent)).toEqual([
      "My portal",
      "My favorites",
      "My requests",
      "My offers",
      "Profile",
      "Log out"
    ]);
    expect(links[0].getAttribute("href")).toMatch(/\/portal$/);
    expect(links[5].getAttribute("href")).toMatch(/\/secur\/logout\.jsp$/);
  });

  it("closes on Escape and returns focus to the button", async () => {
    const element = mount();
    toggleOf(element).click();
    await Promise.resolve();

    panelOf(element).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    await Promise.resolve();

    expect(toggleOf(element).getAttribute("aria-expanded")).toBe("false");
    expect(element.shadowRoot.activeElement).toBe(toggleOf(element));
  });

  it("closes on a click outside", async () => {
    const element = mount();
    toggleOf(element).click();
    await Promise.resolve();

    document.body.click();
    await Promise.resolve();

    expect(panelOf(element).hidden).toBe(true);
  });
});
