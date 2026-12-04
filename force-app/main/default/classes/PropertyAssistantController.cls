/**
 * @description Entry point for the property assistant. The LLM only produces
 * criteria; PropertyService performs the search. Imperative because it makes a
 * callout (cacheable methods cannot). Errors reach the client as a friendly
 * AuraHandledException, never as a stack trace.
 */
public with sharing class PropertyAssistantController {
  private static final Integer MAX_MATCHES = 4;
  private static final String FRIENDLY_ERROR = 'The assistant is unavailable right now. Please try again.';

  public class AssistantResult {
    @AuraEnabled
    public AssistantCriteria criteria;
    @AuraEnabled
    public List<PropertyCardDTO> matches;
    @AuraEnabled
    public String message;
  }

  @TestVisible
  private static LlmService llm = new LlmService();

  @AuraEnabled
  public static AssistantResult suggest(String query) {
    try {
      AssistantCriteria criteria = llm.extractCriteria(query);
      List<PropertyCardDTO> matches = new PropertyService()
        .searchByCriteria(criteria, MAX_MATCHES);
      AssistantResult r = new AssistantResult();
      r.criteria = criteria;
      r.matches = matches;
      r.message = matches.isEmpty()
        ? 'No exact matches — try widening your budget or area.'
        : 'Found ' + matches.size() + ' properties that fit your request.';
      return r;
    } catch (LlmService.LlmException e) {
      System.debug(
        LoggingLevel.WARN,
        'Assistant LLM failure: ' + e.getMessage()
      );
      throw new AuraHandledException(FRIENDLY_ERROR);
    } catch (Exception e) {
      System.debug(
        LoggingLevel.ERROR,
        'Assistant failure: ' +
          e.getTypeName() +
          ' at line ' +
          e.getLineNumber() +
          ': ' +
          e.getMessage()
      );
      throw new AuraHandledException(FRIENDLY_ERROR);
    }
  }
}
