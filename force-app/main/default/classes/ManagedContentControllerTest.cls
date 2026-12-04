@IsTest
private class ManagedContentControllerTest {
  private class FakeSource implements ManagedContentController.DeliverySource {
    String channelId;
    List<ConnectApi.ManagedContentDeliveryDocument> docs = new List<ConnectApi.ManagedContentDeliveryDocument>();
    String requestedChannel;
    Integer requestedSize;

    public String findChannelId(String channelName) {
      return channelId;
    }

    public List<ConnectApi.ManagedContentDeliveryDocument> fetchGuides(
      String channelId,
      Integer pageSize
    ) {
      requestedChannel = channelId;
      requestedSize = pageSize;
      return docs;
    }
  }

  private static FakeSource install(String defaultChannelId) {
    FakeSource fake = new FakeSource();
    fake.channelId = defaultChannelId;
    ManagedContentController.source = fake;
    return fake;
  }

  private static ConnectApi.ManagedContentDeliveryDocument guide(
    String slug,
    String publishDate,
    String excerpt,
    String body,
    String coverUrl
  ) {
    Map<String, Object> nodes = new Map<String, Object>{
      'title' => 'Title ' + slug,
      'slug' => slug,
      'publishDate' => publishDate,
      'body' => body
    };
    if (excerpt != null) {
      nodes.put('excerpt', excerpt);
    }
    if (coverUrl != null) {
      nodes.put('cover', new Map<String, Object>{ 'url' => coverUrl });
    }
    ConnectApi.ManagedContentDeliveryDocument doc = new ConnectApi.ManagedContentDeliveryDocument();
    doc.urlName = slug;
    doc.contentBody = nodes;
    return doc;
  }

  @IsTest
  static void listMapsNodesAndSortsOldestFirst() {
    FakeSource fake = install('defaultChannel');
    fake.docs.add(
      guide(
        'newer',
        '2026-08-10',
        'Short teaser',
        '<p>Ignored body</p>',
        'https://img.test/newer.jpg'
      )
    );
    fake.docs.add(
      guide('older', '2026-08-02', null, '<p>Hello <b>world</b></p>', null)
    );

    Test.startTest();
    List<GuideSummaryDTO> result = ManagedContentController.getGuides(null, 9);
    Test.stopTest();

    Assert.areEqual(2, result.size());
    Assert.areEqual('older', result[0].slug, 'Guides are sorted oldest first');
    Assert.areEqual(
      'Hello world',
      result[0].excerpt,
      'Excerpt is derived from the body without tags'
    );
    Assert.isNull(result[0].coverUrl, 'No cover node means no cover URL');
    Assert.areEqual(
      'Short teaser',
      result[1].excerpt,
      'An explicit excerpt wins over the body'
    );
    Assert.areEqual('https://img.test/newer.jpg', result[1].coverUrl);
    Assert.areEqual(
      'defaultChannel',
      fake.requestedChannel,
      'The default channel is used when none is configured'
    );
  }

  @IsTest
  static void pageSizeIsDefaultedAndCapped() {
    FakeSource fake = install('defaultChannel');

    ManagedContentController.getGuides('explicitChannel', 100);
    Assert.areEqual(
      25,
      fake.requestedSize,
      'Page size is capped when bodies are included'
    );
    Assert.areEqual(
      'explicitChannel',
      fake.requestedChannel,
      'A configured channel is used as is'
    );

    ManagedContentController.getGuides('explicitChannel', null);
    Assert.areEqual(
      9,
      fake.requestedSize,
      'A missing page size falls back to the default'
    );
  }

  @IsTest
  static void missingChannelYieldsEmptyResults() {
    install(null);

    Assert.isTrue(ManagedContentController.getGuides(null, 9).isEmpty());
    Assert.isNull(ManagedContentController.getGuideBySlug('any', null));
  }

  @IsTest
  static void detailBySlugIncludesReadingTime() {
    FakeSource fake = install('defaultChannel');
    String body = '<p>' + 'word '.repeat(450) + '</p>';
    fake.docs.add(guide('other', '2026-08-01', null, '<p>Other</p>', null));
    fake.docs.add(
      guide('target', '2026-08-02', null, body, 'https://img.test/target.jpg')
    );

    ManagedContentController.GuideDetailDTO result = ManagedContentController.getGuideBySlug(
      'target',
      null
    );

    Assert.areEqual('Title target', result.title);
    Assert.areEqual(
      3,
      result.readingTime,
      '450 words at 200 words per minute round up to 3 minutes'
    );
    Assert.areEqual(body, result.bodyRichText);
    Assert.areEqual('https://img.test/target.jpg', result.coverUrl);
  }

  @IsTest
  static void unknownOrBlankSlugReturnsNull() {
    FakeSource fake = install('defaultChannel');
    fake.docs.add(guide('known', '2026-08-02', null, '<p>Body</p>', null));

    Assert.isNull(
      ManagedContentController.getGuideBySlug('unknown', null),
      'Unknown slug is a normal not-found result'
    );
    Assert.isNull(ManagedContentController.getGuideBySlug('', null));
  }

  @isTest
  static void realSourceResolvesAnUnknownChannelToNull() {
    ManagedContentController.DeliverySource real = new ManagedContentController.ConnectApiDeliverySource();

    Test.startTest();
    String channelId = real.findChannelId('No Such Channel');
    Test.stopTest();

    Assert.isNull(channelId, 'An unknown channel name must resolve to null');
  }
}
