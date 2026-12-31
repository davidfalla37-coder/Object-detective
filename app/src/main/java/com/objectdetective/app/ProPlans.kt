package com.objectdetective.app

internal object ProPlans {
    fun matches(id: String, period: String): Boolean =
        (id == "monthly" && period == "P1M") || (id == "annual" && period == "P1Y")

    // Play returns localized, rounded amounts in millionths of a currency unit.
    // GBP plans must match the advertised customer prices exactly, including
    // tax-inclusive rounding where applicable. Other currencies keep Play's
    // localized price; do not attempt an exchange-rate conversion here.
    fun priceMatches(id: String, period: String, currency: String, micros: Long): Boolean {
        if (!matches(id, period) || micros <= 0 || !currency.matches(Regex("[A-Z]{3}")) ||
            currency == "XXX" || currency == "XTS") return false
        val approvedGbpMicros = if (id == "monthly") 7_990_000L else 69_990_000L
        return currency != "GBP" || micros == approvedGbpMicros
    }
}
