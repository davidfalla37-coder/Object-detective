package com.objectdetective.app

import java.security.MessageDigest
import java.time.Instant

/**
 * Native-only, in-memory account and subscription boundary. No token is written
 * to WebView, JavaScript, preferences, logs or Android backups.
 *
 * A recoverable account must be independently authenticated by the identity
 * provider before installing a session. All AI access still requires fresh
 * server verification; an unexpired local candidate is not an entitlement.
 */
internal class NativeCheckoutSession(private val now: () -> Instant = Instant::now) {
    internal class Ticket internal constructor(
        internal val accountId: String,
        internal val bearer: String,
        internal val expiresAt: Instant
    )
    internal class Candidate internal constructor(
        internal val token: String,
        internal val expiresAt: Instant
    )
    internal class RequestCredentials internal constructor(
        internal val ticket: Ticket,
        internal val purchaseToken: String?
    )
    private var ticket: Ticket? = null
    private var candidate: Candidate? = null

    @Synchronized
    fun installVerifiedAccount(userId: String, bearer: String, expiresAt: Instant): Ticket {
        require(userId.isNotBlank() && userId.length <= 256 && userId.none { it.isISOControl() })
        require(bearer.isNotBlank() && bearer.length <= 8192 && bearer.none { it.isWhitespace() || it.isISOControl() })
        require(expiresAt.isAfter(now()))
        // Always invalidate outstanding asynchronous checkout work, even on
        // same-account reauthentication. Restore from Google Play, not a cache.
        candidate = null
        return Ticket(accountIdFor(userId), bearer, expiresAt).also { ticket = it }
    }

    @Synchronized
    fun current(): Ticket? {
        val current = ticket ?: return null
        if (!current.expiresAt.isAfter(now())) { signOut(); return null }
        return current
    }

    @Synchronized
    fun isCurrent(expected: Ticket): Boolean = current() === expected

    @Synchronized
    fun acceptVerifiedPurchase(expected: Ticket, accountId: String, purchaseToken: String, expiry: Instant): Boolean {
        if (!isCurrent(expected) || expected.accountId != accountId ||
            purchaseToken.isBlank() || purchaseToken.length > 4096 ||
            purchaseToken.any { it.isWhitespace() || it.isISOControl() } || !expiry.isAfter(now())) return false
        candidate = Candidate(purchaseToken, expiry)
        return true
    }

    @Synchronized
    fun clearVerifiedPurchase(expected: Ticket) {
        if (isCurrent(expected)) candidate = null
    }

    @Synchronized
    fun credentialsForAi(): RequestCredentials? {
        val current = current() ?: return null
        if (candidate?.expiresAt?.isAfter(now()) != true) candidate = null
        val token = candidate?.token
        // Server alone decides Free, paid or complimentary entitlement. A
        // missing token still allows the server to check a lifetime grant.
        return RequestCredentials(current, token)
    }

    @Synchronized
    fun signOut() { ticket = null; candidate = null }

    companion object {
        internal fun accountIdFor(userId: String): String =
            MessageDigest.getInstance("SHA-256")
                .digest(("object-detective-play:" + userId).toByteArray(Charsets.UTF_8))
                .joinToString("") { "%02x".format(it.toInt() and 0xff) }
    }
}
