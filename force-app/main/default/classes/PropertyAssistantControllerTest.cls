@isTest
private class PropertyAssistantControllerTest {
  // Fixed criteria, no HTTP callout.
  private class StubLlm extends LlmService {
    public override AssistantCriteria extractCriteria(String userQuery) {
      AssistantCriteria c = new AssistantCriteria();
      c.dealType = 'Sale';
      c.city = 'Berlin';
      c.minBedrooms = 2;
      c.maxPrice = 200000;
      return c;
    }
  }

  // Simulates an LLM outage.
  private class FailingLlm extends LlmService {
    public override AssistantCriteria extractCriteria(String userQuery) {
      throw new LlmService.LlmException('LLM_HTTP_500');
    }
  }

  // Valid criteria that match nothing in the seed data.
  private class NoMatchLlm extends LlmService {
    public override AssistantCriteria extractCriteria(String userQuery) {
      AssistantCriteria c = new AssistantCriteria();
      c.city = 'Paris';
      return c;
    }
  }

  // Simulates a defect in our own code, not an LLM failure.
  private class BuggyLlm extends LlmService {
    public override AssistantCriteria extractCriteria(String userQuery) {
      String missing;
      missing.length(); // genuine NullPointerException
      return null;
    }
  }

  @TestSetup
  static void setup() {
    // Factory default: Sale, Berlin, 2 bedrooms, 100000 -> matches the stub.
    List<Property__c> data = TestDataFactory.buildProperties(
      7,
      false,
      'Available'
    );
    // Records 0-2 match. Each of the rest fails exactly one criterion.
    data[3].Deal_Type__c = 'Rent';
    data[4].Address_City__c = 'Hamburg';
    data[5].Bedrooms__c = 1;
    data[6].Price__c = 300000;
    insert data;
  }

  @isTest
  static void suggest_searchesByEveryCriterion() {
    PropertyAssistantController.llm = new StubLlm();

    Test.startTest();
    PropertyAssistantController.AssistantResult r = PropertyAssistantController.suggest(
      '2-bed flat to buy in Berlin under 200k'
    );
    Test.stopTest();

    System.assertEquals(
      'Sale',
      r.criteria.dealType,
      'Criteria returned to the client'
    );
    System.assertEquals(
      3,
      r.matches.size(),
      'Only properties matching every criterion'
    );
    System.assert(
      r.message.startsWith('Found 3'),
      'Message reflects the result'
    );
  }

  @isTest
  static void suggest_llmFailure_surfacesHandledError() {
    PropertyAssistantController.llm = new FailingLlm();

    Test.startTest();
    try {
      PropertyAssistantController.suggest('anything');
      System.assert(false, 'LLM failure must surface as a handled error');
    } catch (AuraHandledException e) {
      // The exception type is the contract; getMessage() is unreliable in tests.
    }
    Test.stopTest();
  }

  @isTest
  static void suggest_noMatches_explains() {
    PropertyAssistantController.llm = new NoMatchLlm();

    Test.startTest();
    PropertyAssistantController.AssistantResult r = PropertyAssistantController.suggest(
      'flat in Paris'
    );
    Test.stopTest();

    System.assert(r.matches.isEmpty(), 'Nothing matches Paris');
    System.assert(
      r.message.startsWith('No exact matches'),
      'Message suggests widening the search'
    );
  }

  @isTest
  static void suggest_unexpectedError_surfacesHandledError() {
    PropertyAssistantController.llm = new BuggyLlm();

    Test.startTest();
    try {
      PropertyAssistantController.suggest('anything');
      System.assert(
        false,
        'An unexpected error must surface as a handled error'
      );
    } catch (AuraHandledException e) {
      // Same friendly error for the client; the debug log tells the two branches apart.
    }
    Test.stopTest();
  }
}
