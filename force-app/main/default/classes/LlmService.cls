/**
 * @description Single place that calls the LLM. Turns a natural-language query
 * into structured AssistantCriteria. No URL or secret in code: the endpoint is a
 * Named Credential and the Authorization header is injected by the platform.
 */
public virtual with sharing class LlmService {
  @TestVisible
  private static final String NC_PATH = 'callout:OpenAI_LLM/v1/chat/completions';
  private static final Integer TIMEOUT_MS = 20000;
  @TestVisible
  private static LLM_Setting__mdt config = LLM_Setting__mdt.getInstance(
    'Default'
  );

  public class LlmException extends Exception {
  }

  /** @description Natural language -> criteria JSON (as returned by the model). */
  public virtual AssistantCriteria extractCriteria(String userQuery) {
    if (String.isBlank(userQuery)) {
      throw new LlmException('EMPTY_QUERY');
    }
    if (config == null || String.isBlank(config.Model__c)) {
      throw new LlmException('LLM_NOT_CONFIGURED');
    }
    HttpRequest req = new HttpRequest();
    req.setEndpoint(NC_PATH);
    req.setMethod('POST');
    req.setHeader('Content-Type', 'application/json');
    req.setTimeout(TIMEOUT_MS);
    req.setBody(buildBody(userQuery));
    // No Authorization header here: the External Credential injects it.

    HttpResponse res;
    try {
      res = new Http().send(req);
    } catch (CalloutException e) {
      // Timeout or unreachable provider: an LLM failure, not a code defect.
      throw new LlmException('LLM_UNREACHABLE');
    }

    if (res.getStatusCode() != 200) {
      throw new LlmException('LLM_HTTP_' + res.getStatusCode());
    }
    String content = parseModelContent(res.getBody());
    AssistantCriteria criteria;
    try {
      criteria = (AssistantCriteria) JSON.deserialize(
        content,
        AssistantCriteria.class
      );
    } catch (Exception e) {
      throw new LlmException('LLM_BAD_JSON');
    }
    // The model's output is untrusted input: keep only values the data can match.
    criteria.dealType = canonical(
      criteria.dealType,
      picklistValues(Property__c.Deal_Type__c)
    );
    criteria.propertyType = canonical(
      criteria.propertyType,
      picklistValues(Property__c.Property_Type__c)
    );
    return criteria;
  }

  private String buildBody(String userQuery) {
    Map<String, Object> sys = new Map<String, Object>{
      'role' => 'system',
      'content' => 'You map a property search request to JSON with keys: ' +
      'dealType (one of: ' +
      String.join(picklistValues(Property__c.Deal_Type__c), ', ') +
      '), ' +
      'propertyType (one of: ' +
      String.join(picklistValues(Property__c.Property_Type__c), ', ') +
      '), ' +
      'city, maxPrice (number), minBedrooms (number). ' +
      'Omit any key you cannot map to these values. Reply with a single JSON object, no prose.'
    };
    Map<String, Object> usr = new Map<String, Object>{
      'role' => 'user',
      'content' => userQuery
    };
    Map<String, Object> payload = new Map<String, Object>{
      'model' => config.Model__c,
      'temperature' => 0,
      'response_format' => new Map<String, Object>{ 'type' => 'json_object' },
      'messages' => new List<Object>{ sys, usr }
    };
    return JSON.serialize(payload);
  }

  /** @description Active picklist values, read from the schema so the prompt never drifts from the data. */
  private static List<String> picklistValues(Schema.SObjectField field) {
    List<String> values = new List<String>();
    for (Schema.PicklistEntry e : field.getDescribe().getPicklistValues()) {
      if (e.isActive()) {
        values.add(e.getValue());
      }
    }
    return values;
  }

  /** @description Canonical allowed value for a model-supplied one (case-insensitive), or null if unknown. */
  @TestVisible
  private static String canonical(String value, List<String> allowed) {
    if (String.isBlank(value)) {
      return null;
    }
    for (String a : allowed) {
      if (a.equalsIgnoreCase(value.trim())) {
        return a;
      }
    }
    return null;
  }

  /** @description Extract choices[0].message.content from an OpenAI-compatible response. */
  @TestVisible
  private String parseModelContent(String responseBody) {
    Map<String, Object> root = (Map<String, Object>) JSON.deserializeUntyped(
      responseBody
    );
    List<Object> choices = (List<Object>) root.get('choices');
    if (choices == null || choices.isEmpty()) {
      throw new LlmException('LLM_NO_CHOICES');
    }
    Map<String, Object> first = (Map<String, Object>) choices[0];
    Map<String, Object> msg = (Map<String, Object>) first.get('message');
    return (String) msg.get('content');
  }
}
