/**
 * @description HttpCalloutMock for geocoding tests. Returns a canned
 * response instead of a real call, and can simulate a read timeout.
 */
@isTest
public class NominatimMock implements HttpCalloutMock {
  private Integer status;
  private String body;
  private Boolean throwTimeout;
  public Integer calls = 0;

  public NominatimMock(Integer status, String body) {
    this.status = status;
    this.body = body;
  }

  public static NominatimMock timeout() {
    NominatimMock m = new NominatimMock(200, '[]');
    m.throwTimeout = true;
    return m;
  }

  public HttpResponse respond(HttpRequest req) {
    this.calls++;
    // The provider must always identify itself; the service rejects default agents.
    System.assertNotEquals(
      null,
      req.getHeader('User-Agent'),
      'User-Agent must be set'
    );
    if (throwTimeout == true) {
      throw new CalloutException('Read timed out');
    }
    HttpResponse res = new HttpResponse();
    res.setStatusCode(status);
    res.setBody(body);
    return res;
  }
}
