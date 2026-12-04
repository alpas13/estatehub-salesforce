/**
 * Browser APIs jsdom does not implement. They exist in every real browser, so
 * components use them directly and the test environment fills the gap here.
 */
window.matchMedia =
  window.matchMedia ||
  function matchMedia() {
    return {
      matches: false,
      media: "",
      addEventListener() {},
      removeEventListener() {}
    };
  };

Element.prototype.scrollIntoView =
  Element.prototype.scrollIntoView || jest.fn();
