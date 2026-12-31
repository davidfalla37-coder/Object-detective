package com.objectdetective.app

import org.junit.Test
import org.junit.Assert.*

class ProPlansTest {
    @Test fun checkBasePlans() {
        assertEquals("object_detective_pro", BuildConfig.PLAY_PRO_PRODUCT_ID)
        for (id in listOf("monthly","annual","other",""))
            for (period in listOf("P1M","P1Y","P1W","P3M",""))
                assertEquals((id to period) in setOf("monthly" to "P1M", "annual" to "P1Y"), ProPlans.matches(id,period))
    }

    @Test fun exactGbpPricesOnly() {
        assertTrue(ProPlans.priceMatches("monthly", "P1M", "GBP", 7_990_000L))
        assertTrue(ProPlans.priceMatches("annual", "P1Y", "GBP", 69_990_000L))
        // Reproduce the actual UK draft mismatch and adjacent rounded prices.
        for (price in listOf(83_990_000L, 58_320_000L, 69_980_000L, 70_000_000L, 7_990_000L))
            assertFalse(ProPlans.priceMatches("annual", "P1Y", "GBP", price))
        for (price in listOf(7_980_000L, 8_000_000L, 9_590_000L, 69_990_000L))
            assertFalse(ProPlans.priceMatches("monthly", "P1M", "GBP", price))
    }

    @Test fun localizedNonGbpPricesRemainEligible() {
        assertTrue(ProPlans.priceMatches("monthly", "P1M", "USD", 9_990_000L))
        assertTrue(ProPlans.priceMatches("annual", "P1Y", "EUR", 99_990_000L))
        assertTrue(ProPlans.priceMatches("annual", "P1Y", "JPY", 15_900_000_000L))
        assertTrue(ProPlans.priceMatches("monthly", "P1M", "INR", 699_000_000L))
    }

    @Test fun rejectInvalidCurrencyAmountAndPlanShape() {
        for (code in listOf("", "gbp", "GB", "GBP ", "XXX", "XTS", "$"))
            assertFalse(ProPlans.priceMatches("annual", "P1Y", code, 69_990_000L))
        for (amount in listOf(0L, -1L))
            assertFalse(ProPlans.priceMatches("monthly", "P1M", "USD", amount))
        for (currency in listOf("GBP", "USD")) {
            assertFalse(ProPlans.priceMatches("other", "P1M", currency, 7_990_000L))
            assertFalse(ProPlans.priceMatches("monthly", "P1Y", currency, 7_990_000L))
            assertFalse(ProPlans.priceMatches("annual", "P1M", currency, 69_990_000L))
        }
    }
}
