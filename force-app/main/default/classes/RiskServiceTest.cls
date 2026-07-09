@isTest
private class RiskServiceTest {

    @isTest
    static void recalcElevated() {
        // aum 5M (+10), heldAway 6M -> concentration 0.545 (+50) => 60 => Elevated
        Account a = new Account(Name = 'UHNW House', AUM__c = 5000000, Held_Away_Assets__c = 6000000);
        insert a;

        Test.startTest();
        RiskService.RiskResult r = RiskService.recalc(a.Id);
        Test.stopTest();

        System.assertEquals('Elevated', r.riskTier, 'Expected Elevated tier');
        System.assertEquals(60, r.score, 'Expected score 60');
        Account updated = [SELECT Risk_Tier__c FROM Account WHERE Id = :a.Id];
        System.assertEquals('Elevated', updated.Risk_Tier__c, 'Record should be updated');
    }

    @isTest
    static void recalcModerate() {
        // aum 3M (+10), heldAway 1.2M -> concentration 0.2857 (+25) => 35 => Moderate
        Account a = new Account(Name = 'HNW House', AUM__c = 3000000, Held_Away_Assets__c = 1200000);
        insert a;

        RiskService.RiskResult r = RiskService.recalc(a.Id);

        System.assertEquals('Moderate', r.riskTier, 'Expected Moderate tier');
        System.assertEquals(35, r.score, 'Expected score 35');
    }

    @isTest
    static void recalcLow() {
        // aum 100k (0), no held-away (0) => 0 => Low
        Account a = new Account(Name = 'Mass House', AUM__c = 100000, Held_Away_Assets__c = 0);
        insert a;

        RiskService.RiskResult r = RiskService.recalc(a.Id);

        System.assertEquals('Low', r.riskTier, 'Expected Low tier');
        System.assertEquals(0, r.score, 'Expected score 0');
    }

    @isTest
    static void recalcHandlesNulls() {
        Account a = new Account(Name = 'Empty House');
        insert a;

        RiskService.RiskResult r = RiskService.recalc(a.Id);

        System.assertEquals('Low', r.riskTier, 'Null financials should resolve to Low');
    }
}
