trigger PropertyTrigger on Property__c(
  before insert,
  before update,
  after insert,
  after update
) {
  if (Trigger.isBefore && Trigger.isInsert) {
    PropertyTriggerHandler.handleBeforeInsert(Trigger.new);
  }
  if (Trigger.isBefore && Trigger.isUpdate) {
    PropertyTriggerHandler.handleBeforeUpdate(Trigger.new);
  }
  if (Trigger.isAfter && Trigger.isInsert) {
    PropertyTriggerHandler.handleAfterInsert(Trigger.new);
  }
  if (Trigger.isAfter && Trigger.isUpdate) {
    PropertyTriggerHandler.handleAfterUpdate(Trigger.new);
  }
}
