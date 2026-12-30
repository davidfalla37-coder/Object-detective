package com.objectdetective.app

internal object ProPlans {
    fun matches(id: String, period: String): Boolean =
        (id == "monthly" && period == "P1M") || (id == "annual" && period == "P1Y")
}
