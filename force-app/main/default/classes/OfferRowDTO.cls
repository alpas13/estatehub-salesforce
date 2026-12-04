public class OfferRowDTO {
  @AuraEnabled
  public String name;
  @AuraEnabled
  public String propertyTitle;
  @AuraEnabled
  public String propertySlug;
  @AuraEnabled
  public Decimal amount;
  @AuraEnabled
  public String currencyIso;
  @AuraEnabled
  public String status;
  @AuraEnabled
  public Datetime submittedDate;
}
