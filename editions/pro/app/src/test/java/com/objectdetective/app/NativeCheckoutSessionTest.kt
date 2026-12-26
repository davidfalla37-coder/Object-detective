package com.objectdetective.app

import org.junit.Assert.*
import org.junit.Test
import java.time.Instant

class NativeCheckoutSessionTest {
    private var clock = Instant.parse("2026-12-26T19:00:00Z")
    private val store = NativeCheckoutSession { clock }
    private fun login(id: String = "verified-user") =
        store.installVerifiedAccount(id, "fixture-native-bearer", clock.plusSeconds(3600))

    @Test fun noCredentialsBeforeRecoverableLogin() {
        assertNull(store.current())
        assertNull(store.credentialsForAi())
    }

    @Test fun accountIdMatchesServerHash() {
        assertEquals("7d8d2c2fc2c845cf0b6e1bfb920000e40b28da656888153beb2e1bd615b38090", login().accountId)
    }

    @Test fun paidCandidateRequiresAccountBindingAndFutureExpiry() {
        val ticket = login()
        assertNull(store.credentialsForAi()?.purchaseToken)
        assertFalse(store.acceptVerifiedPurchase(ticket, "other-account", "fixture-purchase", clock.plusSeconds(60)))
        assertFalse(store.acceptVerifiedPurchase(ticket, ticket.accountId, "fixture-purchase", clock))
        assertFalse(store.acceptVerifiedPurchase(ticket, ticket.accountId, "bad token", clock.plusSeconds(60)))
        assertTrue(store.acceptVerifiedPurchase(ticket, ticket.accountId, "fixture-purchase", clock.plusSeconds(60)))
        assertEquals("fixture-purchase", store.credentialsForAi()?.purchaseToken)
        assertSame(ticket, store.credentialsForAi()?.ticket)
    }

    @Test fun accountSwitchCannotInheritOldPurchase() {
        val first = login()
        assertTrue(store.acceptVerifiedPurchase(first, first.accountId, "old-purchase", clock.plusSeconds(60)))
        val second = login("different-account")
        assertNull(store.credentialsForAi()?.purchaseToken)
        assertFalse(store.acceptVerifiedPurchase(first, first.accountId, "late-callback", clock.plusSeconds(120)))
        assertSame(second, store.current())
    }

    @Test fun reauthenticationRequiresRestoreAndRejectsOldCallback() {
        val former = login()
        assertTrue(store.acceptVerifiedPurchase(former, former.accountId, "existing-purchase", clock.plusSeconds(60)))
        val current = login()
        assertEquals(former.accountId,current.accountId)
        assertFalse(store.isCurrent(former))
        assertNull(store.credentialsForAi()?.purchaseToken)
        assertFalse(store.acceptVerifiedPurchase(former, former.accountId, "stale-purchase", clock.plusSeconds(60)))
        assertTrue(store.acceptVerifiedPurchase(current, current.accountId, "restored-purchase", clock.plusSeconds(60)))
        assertEquals("restored-purchase",store.credentialsForAi()?.purchaseToken)
    }

    @Test fun expiredPurchaseClearsCandidateAndKeepsServerGrantCheckPossible() {
        val ticket = login()
        assertTrue(store.acceptVerifiedPurchase(ticket,ticket.accountId,"purchase",clock.plusSeconds(1)))
        clock = clock.plusSeconds(2)
        assertNull(store.credentialsForAi()?.purchaseToken)
        assertSame(ticket,store.credentialsForAi()?.ticket)
    }

    @Test fun expiredIdentityAndLogoutInvalidateOutstandingCallbacks() {
        val ticket=login()
        clock = clock.plusSeconds(3601)
        assertNull(store.credentialsForAi())
        assertFalse(store.acceptVerifiedPurchase(ticket,ticket.accountId,"late",clock.plusSeconds(60)))
        val next=login()
        store.signOut()
        assertNull(store.credentialsForAi())
        assertFalse(store.acceptVerifiedPurchase(next,next.accountId,"late",clock.plusSeconds(60)))
    }

    @Test fun clearForCurrentAccountDoesNotClearAnotherAccount() {
        val old=login()
        val current=login("new-account")
        assertTrue(store.acceptVerifiedPurchase(current,current.accountId,"restored",clock.plusSeconds(60)))
        store.clearVerifiedPurchase(old)
        assertEquals("restored",store.credentialsForAi()?.purchaseToken)
        store.clearVerifiedPurchase(current)
        assertNull(store.credentialsForAi()?.purchaseToken)
    }

    @Test fun invalidIdentityOrBearerCannotCreateSession() {
        for (invalid in listOf("", "bad token", "line\nfeed", "x".repeat(8193))) {
            try { store.installVerifiedAccount("test",invalid,clock.plusSeconds(60)); fail("Invalid bearer accepted") }
            catch (_: IllegalArgumentException) {}
        }
        assertNull(store.current())
    }

    @Test fun credentialsDoNotAppearInObjectToString() {
        val ticket=login()
        assertTrue(store.acceptVerifiedPurchase(ticket,ticket.accountId,"secret-purchase",clock.plusSeconds(60)))
        assertFalse(ticket.toString().contains("fixture-native-bearer"))
        assertFalse(store.credentialsForAi().toString().contains("secret-purchase"))
    }
}
