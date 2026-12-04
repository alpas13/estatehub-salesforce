import { createElement } from "@lwc/engine-dom";
import { CurrentPageReference } from "lightning/navigation";
import { getRecord } from "lightning/uiRecordApi";
import EstatePortalNav from "c/estatePortalNav";

const pageRef = (name) => ({
  type: "comm__namedPage",
  attributes: { name }
});

describe("c-estate-portal-nav", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  function mount() {
    const element = createElement("c-estate-portal-nav", {
      is: EstatePortalNav
    });
    document.body.appendChild(element);
    return element;
  }

  const headingOf = (element) => element.shadowRoot.querySelector("h1");
  const linksOf = (element) => [
    ...element.shadowRoot.querySelectorAll('nav[aria-label="Account"] a')
  ];

  it("renders the five account tabs in order with site-relative urls", async () => {
    const element = mount();
    CurrentPageReference.emit(pageRef("My_Offers__c"));
    await Promise.resolve();

    const links = linksOf(element);
    expect(links.map((a) => a.textContent)).toEqual([
      "Dashboard",
      "Favorites",
      "Requests",
      "Offers",
      "Profile"
    ]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "estatehub/portal",
      "estatehub/portal/favorites",
      "estatehub/portal/requests",
      "estatehub/portal/offers",
      "estatehub/portal/profile"
    ]);
  });

  it("marks only the current page tab and shows its heading", async () => {
    const element = mount();
    CurrentPageReference.emit(pageRef("My_Favorites__c"));
    await Promise.resolve();

    const current = linksOf(element).filter(
      (a) => a.getAttribute("aria-current") === "page"
    );
    expect(current.map((a) => a.textContent)).toEqual(["Favorites"]);
    expect(headingOf(element).textContent).toBe("My favorites");
  });

  it("greets the user by first name on the dashboard", async () => {
    const element = mount();
    CurrentPageReference.emit(pageRef("Portal_Home__c"));
    getRecord.emit({
      fields: { FirstName: { value: "Anna" }, Name: { value: "Anna Example" } }
    });
    await Promise.resolve();

    expect(headingOf(element).textContent).toBe("Welcome back, Anna");
  });

  it("greets without a name until the user record arrives", async () => {
    const element = mount();
    CurrentPageReference.emit(pageRef("Portal_Home__c"));
    await Promise.resolve();

    expect(headingOf(element).textContent).toBe("Welcome back");
  });
});
