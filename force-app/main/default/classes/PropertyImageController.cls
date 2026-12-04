/**
 * @description Read-only images for a property gallery. Cacheable, user mode.
 * Ordered by Sort_Order__c so cover and slide order stay deterministic.
 */
public with sharing class PropertyImageController {
  public class ImageDTO {
    @AuraEnabled
    public String id;
    @AuraEnabled
    public String assetKey;
    @AuraEnabled
    public Decimal sortOrder;
    @AuraEnabled
    public String altText;
    @AuraEnabled
    public Boolean isCover;
  }

  @AuraEnabled(cacheable=true)
  public static List<ImageDTO> getImages(Id propertyId) {
    List<ImageDTO> out = new List<ImageDTO>();
    if (propertyId == null) {
      return out;
    }
    for (Property_Image__c img : [
      SELECT Asset_Key__c, Sort_Order__c, Alt_Text__c, Is_Cover__c
      FROM Property_Image__c
      WHERE Property__c = :propertyId
      WITH USER_MODE
      ORDER BY Sort_Order__c ASC NULLS LAST, Id
    ]) {
      ImageDTO d = new ImageDTO();
      d.id = img.Id;
      d.assetKey = img.Asset_Key__c;
      d.sortOrder = img.Sort_Order__c;
      d.altText = img.Alt_Text__c;
      d.isCover = img.Is_Cover__c;
      out.add(d);
    }
    return out;
  }
}
