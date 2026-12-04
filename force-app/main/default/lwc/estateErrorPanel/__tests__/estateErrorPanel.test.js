import { createElement } from "@lwc/engine-dom";
import EstateErrorPanel from "c/estateErrorPanel";

function mount(props = {}) {
  const element = createElement("c-estate-error-panel", {
    is: EstateErrorPanel
  });
  Object.assign(element, props);
  document.body.appendChild(element);
  return element;
}

const q = (el, sel) => el.shadowRoot.querySelector(sel);

describe("c-estate-error-panel", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("uses role=status for empty and role=alert for error", () => {
    expect(
      q(
        mount({ variant: "empty" }),
        '[data-testid="error-panel"]'
      ).getAttribute("role")
    ).toBe("status");
    expect(
      q(
        mount({ variant: "error" }),
        '[data-testid="error-panel"]'
      ).getAttribute("role")
    ).toBe("alert");
  });

  it("shows the default heading and hint of a variant", () => {
    const element = mount({ variant: "error" });
    expect(q(element, ".estate-error__heading").textContent).toBe(
      "Something went wrong"
    );
    expect(q(element, ".estate-error__message").textContent).toBe(
      "We couldn't load this. Please try again."
    );
  });

  it("lets the consumer override heading and hint", () => {
    const element = mount({
      variant: "empty",
      heading: "No properties found",
      friendlyMessage: "Try widening your filters."
    });
    expect(q(element, ".estate-error__heading").textContent).toBe(
      "No properties found"
    );
    expect(q(element, ".estate-error__message").textContent).toBe(
      "Try widening your filters."
    );
  });

  it("links a 404 back home and a permission panel to the login page", () => {
    const notFound = q(
      mount({ variant: "notFound" }),
      '[data-testid="error-action"]'
    );
    expect(notFound.tagName).toBe("A");
    expect(notFound.textContent).toBe("Back to home");
    expect(notFound.getAttribute("href")).toBe("estatehub");

    const permission = q(
      mount({ variant: "permission" }),
      '[data-testid="error-action"]'
    );
    expect(permission.textContent).toBe("Log in");
    expect(permission.getAttribute("href")).toBe("estatehub/login");
  });

  it("renders a labelled action without a url as a button that fires an action event", () => {
    const element = mount({ variant: "empty", actionLabel: "Reset filters" });
    const handler = jest.fn();
    element.addEventListener("action", handler);
    const button = q(element, '[data-testid="error-action"]');

    expect(button.tagName).toBe("BUTTON");
    expect(button.textContent).toBe("Reset filters");
    button.click();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("dispatches a retry event when the retry button is clicked", () => {
    const element = mount({ variant: "error", showRetry: true });
    const handler = jest.fn();
    element.addEventListener("retry", handler);
    q(element, '[data-testid="error-retry"]').click();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("never shows platform error details, even when errors are supplied", () => {
    const element = mount({
      variant: "error",
      errors: { body: { message: "SQL blew up" } }
    });
    expect(element.shadowRoot.textContent).not.toContain("SQL blew up");
  });

  it("keeps the compact strip without a heading for tight spots", () => {
    const element = mount({
      variant: "error",
      compact: true,
      friendlyMessage: "Photos failed."
    });
    expect(q(element, ".estate-error--compact")).not.toBeNull();
    expect(q(element, ".estate-error__heading")).toBeNull();
    expect(q(element, ".estate-error__message").textContent).toBe(
      "Photos failed."
    );
  });
});
