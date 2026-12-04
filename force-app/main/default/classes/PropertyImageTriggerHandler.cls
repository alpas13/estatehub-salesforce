/**
 * @description Keeps exactly one cover image per property. Bulk-safe and recursion-guarded,
 * because the handler updates sibling images with its own DML.
 */
public with sharing class PropertyImageTriggerHandler {
  public static Boolean bypass = false;

  public static void enforceSingleCover(List<Property_Image__c> changed) {
    Set<Id> propertyIds = new Set<Id>();
    for (Property_Image__c img : changed) {
      if (img.Property__c != null) {
        propertyIds.add(img.Property__c);
      }
    }
    if (propertyIds.isEmpty()) {
      return;
    }
    // Images flagged as cover in this transaction win over the current cover.
    Set<Id> justFlagged = new Set<Id>();
    for (Property_Image__c img : changed) {
      if (img.Is_Cover__c == true) {
        justFlagged.add(img.Id);
      }
    }
    // A single query for every image of the affected properties.
    Map<Id, List<Property_Image__c>> byProperty = new Map<Id, List<Property_Image__c>>();
    for (Property_Image__c img : [
      SELECT Id, Property__c, Is_Cover__c, Sort_Order__c
      FROM Property_Image__c
      WHERE Property__c IN :propertyIds
      WITH SYSTEM_MODE
      ORDER BY Sort_Order__c ASC NULLS LAST
    ]) {
      if (!byProperty.containsKey(img.Property__c)) {
        byProperty.put(img.Property__c, new List<Property_Image__c>());
      }
      byProperty.get(img.Property__c).add(img);
    }

    List<Property_Image__c> toUpdate = new List<Property_Image__c>();
    for (Id propId : byProperty.keySet()) {
      List<Property_Image__c> imgs = byProperty.get(propId);
      // Winner: just flagged, else the current cover, else the lowest sort order.
      Id winnerId = null;
      for (Property_Image__c img : imgs) {
        if (justFlagged.contains(img.Id)) {
          winnerId = img.Id;
          break;
        }
      }
      if (winnerId == null) {
        for (Property_Image__c img : imgs) {
          if (img.Is_Cover__c == true) {
            winnerId = img.Id;
            break;
          }
        }
      }
      if (winnerId == null && !imgs.isEmpty()) {
        winnerId = imgs[0].Id;
      }
      // Normalize, collecting only the rows that actually change.
      for (Property_Image__c img : imgs) {
        Boolean shouldBeCover = (img.Id == winnerId);
        if (img.Is_Cover__c != shouldBeCover) {
          toUpdate.add(
            new Property_Image__c(Id = img.Id, Is_Cover__c = shouldBeCover)
          );
        }
      }
    }

    if (!toUpdate.isEmpty()) {
      bypass = true;
      try {
        update as system toUpdate;
      } finally {
        bypass = false;
      }
    }
  }
}
