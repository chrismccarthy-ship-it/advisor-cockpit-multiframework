/**
 * RiskService
 * Apex REST endpoint invoked from the React Advisor Cockpit via sdk.fetch().
 * Recalculates a household's Risk Tier from AUM + held-away concentration.
 *
 * POST /services/apexrest/risk/recalc   body: { "accountId": "001..." }
 */
@RestResource(urlMapping='/risk/*')
global with sharing class RiskService {

    @HttpPost
    global static RiskResult recalc(Id accountId) {
        Account acct = [
            SELECT Id, AUM__c, Held_Away_Assets__c, Risk_Tier__c
            FROM Account
            WHERE Id = :accountId
            LIMIT 1
        ];

        Decimal aum = acct.AUM__c == null ? 0 : acct.AUM__c;
        Decimal heldAway = acct.Held_Away_Assets__c == null ? 0 : acct.Held_Away_Assets__c;
        Decimal total = aum + heldAway;
        Decimal concentration = total == 0 ? 0 : heldAway / total;

        Integer score = 0;
        if (aum >= 10000000) {
            score += 20;
        } else if (aum >= 2000000) {
            score += 10;
        }
        if (concentration >= 0.5) {
            score += 50;
        } else if (concentration >= 0.25) {
            score += 25;
        }

        String tier = score >= 60 ? 'Elevated' : (score >= 30 ? 'Moderate' : 'Low');

        acct.Risk_Tier__c = tier;
        update acct;

        RiskResult result = new RiskResult();
        result.accountId = acct.Id;
        result.riskTier = tier;
        result.score = score;
        return result;
    }

    global class RiskResult {
        global Id accountId;
        global String riskTier;
        global Integer score;
    }
}
