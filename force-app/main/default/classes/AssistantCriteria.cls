/**
 * @description Structured search criteria produced by the LLM.
 * The LLM returns ONLY these fields as JSON; PropertyService performs the search.
 */
public class AssistantCriteria {
  @AuraEnabled
  public String dealType; // 'Sale' | 'Rent'
  @AuraEnabled
  public String propertyType; // 'Apartment' | 'House' | ...
  @AuraEnabled
  public String city;
  @AuraEnabled
  public Decimal maxPrice;
  @AuraEnabled
  public Decimal minBedrooms;
}
