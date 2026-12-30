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
}
