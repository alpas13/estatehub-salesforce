/**
 * @description Thin, read-only controller over Salesforce CMS delivery (ConnectApi).
 * Reads published Guides for a site channel and shapes them into DTOs for LWC.
 */
public with sharing class ManagedContentController {
  private static final String CONTENT_TYPE = 'EstateHub_Guide';
  private static final String LANG = 'en_US';
  private static final Integer DEFAULT_PAGE_SIZE = 9;
  private static final Integer EXCERPT_LENGTH = 160;
  // Platform cap for a page when content bodies are included.
  private static final Integer MAX_PAGE_WITH_BODY = 25;
  // Default CMS channel: the site channel carries the site name.
  private static final String DEFAULT_CHANNEL_NAME = 'EstateHub';

  // Seam for tests: CMS delivery has no test-registration methods and its
  // content is org data, so tests substitute this source.
  @TestVisible
  private static DeliverySource source = new ConnectApiDeliverySource();

  public interface DeliverySource {
    String findChannelId(String channelName);
    List<ConnectApi.ManagedContentDeliveryDocument> fetchGuides(
      String channelId,
      Integer pageSize
    );
  }

  // fetchGuides is not unit-tested: CMS delivery through ConnectApi needs real org
  // content (SeeAllData). It is verified on the Guides page instead.
  @TestVisible
  private class ConnectApiDeliverySource implements DeliverySource {
    public String findChannelId(String channelName) {
      List<ManagedContentChannel> channels = [
        SELECT Id
        FROM ManagedContentChannel
        WHERE Name = :channelName
        WITH SYSTEM_MODE
        LIMIT 1
      ];
      return channels.isEmpty() ? null : channels[0].Id;
    }

    public List<ConnectApi.ManagedContentDeliveryDocument> fetchGuides(
      String channelId,
      Integer pageSize
    ) {
      // Platform call (no HTTP callout, no DML) -> allowed in a cacheable method.
      ConnectApi.ManagedContentDeliveryDocumentCollection page = ConnectApi.ManagedContentDelivery.getManagedContentsForChannel(
        channelId,
        null,
        null,
        CONTENT_TYPE,
        LANG,
        null,
        null,
        true,
        null,
        null,
        null,
        0,
        pageSize,
        false
      );
      List<ConnectApi.ManagedContentDeliveryDocument> docs = new List<ConnectApi.ManagedContentDeliveryDocument>();
      for (
        ConnectApi.AbstractManagedContentDeliveryDocument item : page.contents
      ) {
        docs.add((ConnectApi.ManagedContentDeliveryDocument) item);
      }
      return docs;
    }
  }

  public class GuideDetailDTO {
    @AuraEnabled
    public String title;
    @AuraEnabled
    public String bodyRichText;
    @AuraEnabled
    public String coverUrl;
    @AuraEnabled
    public String publishDate;
    @AuraEnabled
    public Integer readingTime;
  }

  @AuraEnabled(cacheable=true)
  public static List<GuideSummaryDTO> getGuides(
    String channelId,
    Integer pageSize
  ) {
    String resolved = resolveChannelId(channelId);
    if (String.isBlank(resolved)) {
      return new List<GuideSummaryDTO>();
    }
    Integer safeSize = (pageSize == null ||
      pageSize <= 0)
      ? DEFAULT_PAGE_SIZE
      : Math.min(pageSize, MAX_PAGE_WITH_BODY);
    List<GuideSummaryDTO> out = new List<GuideSummaryDTO>();
    for (
      ConnectApi.ManagedContentDeliveryDocument doc : source.fetchGuides(
        resolved,
        safeSize
      )
    ) {
      out.add(toSummary(doc));
    }
    out.sort();
    return out;
  }

  @AuraEnabled(cacheable=true)
  public static GuideDetailDTO getGuideBySlug(String slug, String channelId) {
    String resolved = resolveChannelId(channelId);
    if (String.isBlank(slug) || String.isBlank(resolved)) {
      return null;
    }
    // Delivery has no lookup by slug: page the guides and match on the slug node.
    for (
      ConnectApi.ManagedContentDeliveryDocument doc : source.fetchGuides(
        resolved,
        MAX_PAGE_WITH_BODY
      )
    ) {
      Map<String, Object> nodes = doc.contentBody;
      if (slug.equals(nodeText(nodes, 'slug'))) {
        GuideDetailDTO d = new GuideDetailDTO();
        d.title = nodeText(nodes, 'title');
        d.bodyRichText = nodeText(nodes, 'body');
        d.coverUrl = nodeUrl(nodes, 'cover');
        d.publishDate = nodeText(nodes, 'publishDate');
        d.readingTime = readingTimeOf(d.bodyRichText);
        return d;
      }
    }
    // Unknown slug is a normal UI path (not-found page), not an error.
    return null;
  }

  // Org-specific channel Ids must not live in site metadata, so an empty
  // channelId falls back to the site channel looked up by name.
  private static String resolveChannelId(String channelId) {
    return String.isNotBlank(channelId)
      ? channelId
      : source.findChannelId(DEFAULT_CHANNEL_NAME);
  }

  private static GuideSummaryDTO toSummary(
    ConnectApi.ManagedContentDeliveryDocument doc
  ) {
    Map<String, Object> nodes = doc.contentBody;
    GuideSummaryDTO d = new GuideSummaryDTO();
    d.title = nodeText(nodes, 'title');
    d.slug = String.isBlank(nodeText(nodes, 'slug'))
      ? doc.urlName
      : nodeText(nodes, 'slug');
    String explicitExcerpt = nodeText(nodes, 'excerpt');
    d.excerpt = String.isNotBlank(explicitExcerpt)
      ? explicitExcerpt
      : excerptOf(nodeText(nodes, 'body'));
    d.coverUrl = nodeUrl(nodes, 'cover');
    d.publishDate = nodeText(nodes, 'publishDate');
    return d;
  }

  private static String nodeText(Map<String, Object> nodes, String key) {
    Object v = nodes == null ? null : nodes.get(key);
    return v instanceof String ? (String) v : null;
  }

  // Nested node values arrive wrapped by the platform; unwrap before reading.
  private static String nodeUrl(Map<String, Object> nodes, String key) {
    Object v = nodes == null ? null : nodes.get(key);
    if (v == null) {
      return null;
    }
    Object unwrapped = (v instanceof Map<String, Object>)
      ? v
      : ConnectApi.ConnectUtilities.unwrapApexWrapper(v);
    if (unwrapped instanceof Map<String, Object>) {
      Object url = ((Map<String, Object>) unwrapped).get('url');
      // The nested value is not always a plain String; use its text form.
      return url == null ? null : String.valueOf(url);
    }
    return null;
  }

  private static String plainText(String richBody) {
    return richBody.replaceAll('<[^>]+>', ' ').replaceAll('\\s+', ' ').trim();
  }

  // Plain-text excerpt for the card; the body is sanitized rich text.
  private static String excerptOf(String richBody) {
    if (String.isBlank(richBody)) {
      return '';
    }
    String plain = plainText(richBody);
    return plain.length() > EXCERPT_LENGTH
      ? plain.substring(0, EXCERPT_LENGTH) + '…'
      : plain;
  }

  // Estimated reading time in whole minutes (~200 words per minute, at least 1).
  private static Integer readingTimeOf(String richBody) {
    if (String.isBlank(richBody)) {
      return 1;
    }
    String plain = plainText(richBody);
    Integer words = String.isBlank(plain) ? 0 : plain.split(' ').size();
    return Math.max(1, Math.ceil(words / 200.0).intValue());
  }
}
