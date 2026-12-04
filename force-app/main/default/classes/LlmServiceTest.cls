@isTest
private class LlmServiceTest {
  @isTest
  static void extractCriteria_success_parsesJson() {
    LlmMock mock = LlmMock.ok(
      '{"dealType":"Sale","city":"Berlin","maxPrice":300000,"minBedrooms":2}'
    );
    Test.setMock(HttpCalloutMock.class, mock);

    Test.startTest();
    AssistantCriteria c = new LlmService()
      .extractCriteria('2-bed flat to buy in Berlin under 300k');
    Test.stopTest();

    System.assertEquals(1, mock.calls, 'Exactly one callout');
    System.assert(
      mock.lastBody.contains(
        '"model":"' + LLM_Setting__mdt.getInstance('Default').Model__c + '"'
      ),
      'Model comes from the setting, not from code'
    );
    System.assertEquals('Sale', c.dealType, 'dealType parsed');
    System.assertEquals('Berlin', c.city, 'city parsed');
    System.assertEquals(300000, c.maxPrice, 'maxPrice parsed');
    System.assertEquals(2, c.minBedrooms, 'minBedrooms parsed');
  }

  @isTest
  static void extractCriteria_noSetting_throwsBeforeCallout() {
    LlmService.config = null;

    Test.startTest();
    try {
      new LlmService().extractCriteria('anything');
      System.assert(false, 'Missing setting must throw before any callout');
    } catch (LlmService.LlmException e) {
      System.assertEquals(
        'LLM_NOT_CONFIGURED',
        e.getMessage(),
        'No silent fallback model'
      );
    }
    Test.stopTest();
  }

  @isTest
  static void extractCriteria_unknownPicklistValues_areNormalizedOrDropped() {
    LlmMock mock = LlmMock.ok(
      '{"dealType":"sale","propertyType":"flat","city":"Berlin"}'
    );
    Test.setMock(HttpCalloutMock.class, mock);

    Test.startTest();
    AssistantCriteria c = new LlmService()
      .extractCriteria('flat to buy in Berlin');
    Test.stopTest();

    System.assertEquals(
      'Sale',
      c.dealType,
      'Case mismatch mapped to the picklist value'
    );
    System.assertEquals(
      null,
      c.propertyType,
      'Unknown value dropped instead of matching nothing'
    );
    System.assertEquals('Berlin', c.city, 'Free-text fields untouched');
    System.assert(
      mock.lastBody.contains('Apartment'),
      'Prompt lists the allowed property types'
    );
  }

  @isTest
  static void extractCriteria_http500_throwsCode() {
    Test.setMock(HttpCalloutMock.class, new LlmMock(500, 'upstream error'));

    Test.startTest();
    try {
      new LlmService().extractCriteria('anything');
      System.assert(false, 'HTTP 500 must throw');
    } catch (LlmService.LlmException e) {
      System.assertEquals(
        'LLM_HTTP_500',
        e.getMessage(),
        'Code names the status only'
      );
    }
    Test.stopTest();
  }

  @isTest
  static void extractCriteria_proseInsteadOfJson_throwsBadJson() {
    Test.setMock(
      HttpCalloutMock.class,
      LlmMock.ok('Sure! Here are your criteria')
    );

    Test.startTest();
    try {
      new LlmService().extractCriteria('anything');
      System.assert(false, 'Non-JSON content must throw');
    } catch (LlmService.LlmException e) {
      System.assertEquals(
        'LLM_BAD_JSON',
        e.getMessage(),
        'Parse failure mapped to a code'
      );
    }
    Test.stopTest();
  }

  @isTest
  static void extractCriteria_noChoices_throws() {
    Test.setMock(HttpCalloutMock.class, new LlmMock(200, '{"choices":[]}'));

    Test.startTest();
    try {
      new LlmService().extractCriteria('anything');
      System.assert(false, 'Empty choices must throw');
    } catch (LlmService.LlmException e) {
      System.assertEquals(
        'LLM_NO_CHOICES',
        e.getMessage(),
        'Empty response mapped to a code'
      );
    }
    Test.stopTest();
  }

  @isTest
  static void extractCriteria_blankQuery_throws() {
    Test.startTest();
    try {
      new LlmService().extractCriteria('   ');
      System.assert(false, 'Blank query must throw before any callout');
    } catch (LlmService.LlmException e) {
      System.assertEquals(
        'EMPTY_QUERY',
        e.getMessage(),
        'Guarded before callout'
      );
    }
    Test.stopTest();
  }

  @isTest
  static void extractCriteria_timeout_throwsUnreachable() {
    Test.setMock(HttpCalloutMock.class, LlmMock.timeout());

    Test.startTest();
    try {
      new LlmService().extractCriteria('anything');
      System.assert(false, 'Timeout must throw');
    } catch (LlmService.LlmException e) {
      System.assertEquals(
        'LLM_UNREACHABLE',
        e.getMessage(),
        'Timeout mapped to a code'
      );
    }
    Test.stopTest();
  }
}
