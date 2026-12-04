import { createElement } from "@lwc/engine-dom";
import EstateNotFound from "c/estateNotFound";

describe("c-estate-not-found", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("shows the 404 state panel", () => {
    const element = createElement("c-estate-not-found", { is: EstateNotFound });
    document.body.appendChild(element);

    const panel = element.shadowRoot.querySelector("c-estate-error-panel");
    expect(panel).not.toBeNull();
    expect(panel.variant).toBe("notFound");
  });
});
