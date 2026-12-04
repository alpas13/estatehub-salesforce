trigger PropertyImageTrigger on Property_Image__c(after insert, after update) {
  if (PropertyImageTriggerHandler.bypass) {
    return;
  }
  PropertyImageTriggerHandler.enforceSingleCover(Trigger.new);
}
