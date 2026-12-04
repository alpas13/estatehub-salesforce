public class CatalogPage {
  @AuraEnabled
  public List<PropertyCardDTO> cards;
  @AuraEnabled
  public Boolean hasMore;
  @AuraEnabled
  public Integer totalCount;
}
