import { createElement } from "@lwc/engine-dom";
import EstateFooter from "c/estateFooter";

describe("c-estate-footer", () => {
  afterEach(() => {
    // The jsdom instance is shared across test cases in a single file so reset the DOM
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("renders the copyright with the current year and the map attribution link", () => {
    const element = createElement("c-estate-footer", { is: EstateFooter });
    document.body.appendChild(element);

    const copyright = element.shadowRoot.querySelector(
      ".estate-footer__copyright"
    );
    expect(copyright.textContent).toBe(
      `© ${new Date().getFullYear()} EstateHub`
    );

    const link = element.shadowRoot.querySelector(
      ".estate-footer__attribution a"
    );
    expect(link.getAttribute("href")).toBe(
      "https://www.openstreetmap.org/copyright"
    );
    expect(link.textContent).toBe("Location data © OpenStreetMap contributors");
  });
});
