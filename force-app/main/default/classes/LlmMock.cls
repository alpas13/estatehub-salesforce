@isTest
public class LlmMock implements HttpCalloutMock {
  private Integer status;
  private String body;
  private Boolean throwTimeout = false;
  public Integer calls = 0;
  public String lastBody;

  public LlmMock(Integer status, String body) {
    this.status = status;
    this.body = body;
  }

  /** @description Simulate a provider that does not answer in time. */
  public static LlmMock timeout() {
    LlmMock m = new LlmMock(200, '{}');
    m.throwTimeout = true;
    return m;
  }

  /** @description Build a valid OpenAI-compatible response whose content is the given string. */
  public static LlmMock ok(String content) {
    String escaped = content.replace('"', '\\"');
    String body =
      '{"choices":[{"message":{"role":"assistant","content":"' +
      escaped +
      '"}}]}';
    return new LlmMock(200, body);
  }

  public HttpResponse respond(HttpRequest req) {
    this.calls++;
    this.lastBody = req.getBody();
    // Apex must not set Authorization: the External Credential injects it.
    System.assertEquals(
      null,
      req.getHeader('Authorization'),
      'Apex must not set Authorization; the credential does'
    );

    if (throwTimeout) {
      throw new CalloutException('Read timed out');
    }

    HttpResponse res = new HttpResponse();
    res.setStatusCode(status);
    res.setBody(body);
    return res;
  }
}
