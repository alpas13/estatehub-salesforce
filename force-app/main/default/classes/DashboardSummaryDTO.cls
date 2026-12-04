/**
 * @description Immutable shape for the portal dashboard KPIs.
 */
public class DashboardSummaryDTO {
  @AuraEnabled
  public Integer favorites;
  @AuraEnabled
  public Integer activeRequests;
  @AuraEnabled
  public Integer offers;
}
