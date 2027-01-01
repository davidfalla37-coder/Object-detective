package com.objectdetective.app

import android.app.Activity
import android.app.AlertDialog
import android.os.Handler
import android.os.Looper
import com.android.billingclient.api.*
import org.json.JSONObject
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import java.time.Instant
import java.util.concurrent.Executors

// Staging controller, not attached to a WebView or enabled in any distributed app.
// The native account/session owner must supply a trusted HTTPS endpoint and an
// authenticated user token, close this controller at logout, and enforce entitlement
// on the server before using paid AI routes. No service account secret belongs here.
internal class PlayCheckout(
    private val activity: Activity,
    private val endpoint: URL,
    private val session: NativeCheckoutSession,
    private val ticket: NativeCheckoutSession.Ticket,
    private val trustedHost: String,
    private val productId: String,
    private val enabled: Boolean = false,
    private val onStatus: (String) -> Unit
) {
    private val handler = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private var closed = false
    private var busy = false
    private var attempt = 0L
    private var verifying = false
    private var client: BillingClient? = null
    private var config: Config? = null
    private data class Config(val product: String, val account: String)
    private val timeout = Runnable {
        if (busy && !closed) {
            disconnect()
            report("Google Play did not respond. Please try again.")
        }
    }

    fun showPlans() = start(false)
    fun restore() = start(true)

    private fun start(restoreOnly: Boolean) {
        if (closed || busy) return
        if (!enabled || activity.packageName != "com.objectdetective.app" ||
            endpoint.protocol != "https" || endpoint.userInfo != null ||
            endpoint.ref != null || endpoint.query != null ||
            endpoint.host != trustedHost || endpoint.port !in listOf(-1,443) ||
            !productId.matches(Regex("[a-z0-9][a-z0-9._]{0,99}")) || !session.isCurrent(ticket)) {
            report("Secure checkout is not enabled. No payment has been taken.")
            return
        }
        busy = true
        val generation = ++attempt
        report("Checking secure subscription configuration…")
        worker.execute {
            val reply = request(JSONObject().put("action", "configuration"))
            val product = reply?.optString("productId").orEmpty()
            val account = reply?.optString("accountId").orEmpty()
            handler.post {
                if (!alive() || attempt != generation) return@post
                if (account == ticket.accountId && product == productId &&
                    reply?.opt("complimentary") == true) {
                    busy = false
                    report("Your account already has lifetime Pro access. No subscription is needed.")
                    return@post
                }
                if ((!restoreOnly && reply?.optBoolean("checkoutReady", false) != true) || product != productId || account != ticket.accountId || !product.matches(Regex("[a-z0-9][a-z0-9._]{0,99}")) ||
                    !account.matches(Regex("[a-f0-9]{64}"))) {
                    busy = false
                    report("Secure verification unavailable. No payment has been taken.")
                } else {
                    config = Config(product, account)
                    connect(restoreOnly, generation)
                }
            }
        }
    }

    private fun connect(restoreOnly: Boolean, generation: Long) {
        try {
            val connection = BillingClient.newBuilder(activity)
                .setListener { result, purchases ->
                    handler.post {
                        if (!alive() || attempt != generation || client == null || verifying) return@post
                        when (result.responseCode) {
                            BillingClient.BillingResponseCode.OK -> verify(purchases.orEmpty())
                            BillingClient.BillingResponseCode.USER_CANCELED -> {
                                disconnect()
                                report("Purchase cancelled.")
                            }
                            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> restoreExisting()
                            else -> { disconnect(); report("Google Play could not complete the purchase. Use Restore purchases to check its status.") }
                        }
                    }
                }
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build()
            client = connection
            handler.postDelayed(timeout, 15000)
            connection.startConnection(object : BillingClientStateListener {
                override fun onBillingSetupFinished(result: BillingResult) {
                    handler.post {
                        if (!alive() || client !== connection) return@post
                        handler.removeCallbacks(timeout)
                        if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                            disconnect(); report("Google Play unavailable. No purchase started.")
                        } else if (restoreOnly) restoreExisting() else checkPurchases(showOffersIfEmpty = true)
                    }
                }
                override fun onBillingServiceDisconnected() {
                    handler.post {
                        if (client === connection) {
                            disconnect()
                            report("Google Play disconnected. Restore purchases to check your subscription.")
                        }
                    }
                }
            })
        } catch (_: Exception) { disconnect(); report("Google Play unavailable.") }
    }

    private fun queryPlans() {
        val connection = client ?: return
        val cfg = config ?: return
        val product = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(cfg.product).setProductType(BillingClient.ProductType.SUBS).build()
        handler.postDelayed(timeout, 15000)
        connection.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(listOf(product)).build()) { result, details ->
            handler.post {
                if (!alive() || client !== connection) return@post
                handler.removeCallbacks(timeout)
                if (verifying) return@post
                val item = details.productDetailsList.firstOrNull { it.productId == cfg.product }
                // Only ordinary auto-renewing monthly or annual base plans; no hidden trials,
                // prepaid plans, instalments or promotional pricing in this first rollout.
                val candidateOffers = item?.subscriptionOfferDetails.orEmpty().filter {
                    it.offerId == null && it.installmentPlanDetails == null && it.pricingPhases.pricingPhaseList.size == 1 &&
                    it.pricingPhases.pricingPhaseList.first().let { phase ->
                        phase.recurrenceMode == ProductDetails.RecurrenceMode.INFINITE_RECURRING &&
                        phase.priceAmountMicros > 0 && ProPlans.matches(it.basePlanId, phase.billingPeriod)
                    }
                }
                val offers = candidateOffers.filter { offer ->
                    val phase = offer.pricingPhases.pricingPhaseList.first()
                    ProPlans.priceMatches(offer.basePlanId, phase.billingPeriod, phase.priceCurrencyCode, phase.priceAmountMicros)
                }
                val priceMismatch = offers.size != candidateOffers.size
                if (result.responseCode != BillingClient.BillingResponseCode.OK || item == null || offers.isEmpty()) {
                    disconnect()
                    report(if (priceMismatch) "Pro plan prices could not be verified. No purchase started."
                        else "No eligible monthly or annual Pro plan is available.")
                    return@post
                }
                val labels = offers.map { offer ->
                    val phase = offer.pricingPhases.pricingPhaseList.first()
                    phase.formattedPrice + if (phase.billingPeriod == "P1M") " per month · auto-renews" else " per year · auto-renews"
                }.toTypedArray()
                AlertDialog.Builder(activity).setTitle(if (priceMismatch) "Object Detective Pro — unverified price withheld" else "Choose Object Detective Pro")
                    .setItems(labels) { _, which ->
                        if (!alive() || client !== connection || verifying) return@setItems
                        val params = BillingFlowParams.ProductDetailsParams.newBuilder()
                            .setProductDetails(item).setOfferToken(offers[which].offerToken).build()
                        val response = connection.launchBillingFlow(activity, BillingFlowParams.newBuilder()
                            .setProductDetailsParamsList(listOf(params)).setObfuscatedAccountId(cfg.account).build())
                        if (response.responseCode != BillingClient.BillingResponseCode.OK) {
                            if (response.responseCode == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) restoreExisting()
                            else { disconnect(); report("Checkout could not start. No purchase confirmed.") }
                        }
                    }
                    .setNegativeButton("Keep Free") { _, _ -> if (client === connection) { disconnect(); report("You can continue using Free.") } }
                    .setOnCancelListener { if (client === connection) disconnect() }.show()
            }
        }
    }

    private fun restoreExisting() = checkPurchases(showOffersIfEmpty = false)

    // An existing or pending purchase must be resolved before presenting offers.
    private fun checkPurchases(showOffersIfEmpty: Boolean) {
        val connection = client ?: return
        busy = true
        handler.removeCallbacks(timeout)
        handler.postDelayed(timeout, 15000)
        connection.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build()) { result, purchases ->
            handler.post {
                if (!alive() || client !== connection) return@post
                handler.removeCallbacks(timeout)
                if (verifying) return@post
                if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                    disconnect()
                    report("Could not check existing purchases. Try Restore purchases before buying.")
                } else if (showOffersIfEmpty && purchases.none { productId in it.products }) {
                    queryPlans()
                } else {
                    verify(purchases, authoritativeRestore = true)
                }
            }
        }
    }

    private fun verify(purchases: List<Purchase>, authoritativeRestore: Boolean = false) {
        val cfg = config ?: return
        if (verifying || !alive()) return
        val generation = attempt
        val matching = purchases.filter { cfg.product in it.products }
        val paid = matching.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }
        if (paid.isEmpty()) {
            if (authoritativeRestore) session.clearVerifiedPurchase(ticket)
            disconnect()
            report(if (matching.any { it.purchaseState == Purchase.PurchaseState.PENDING }) "Payment pending. Pro is not unlocked yet." else "No completed Pro purchase found.")
            return
        }
        busy = true
        verifying = true
        report("Verifying purchase securely…")
        worker.execute {
            // Only the trusted backend can bind and acknowledge purchases. Never log tokens.
            val verified = paid.take(5).mapNotNull { purchase ->
                if (!session.isCurrent(ticket)) return@mapNotNull null
                val reply = request(JSONObject().put("action", "verify").put("purchaseToken", purchase.purchaseToken))
                if (reply?.optBoolean("entitled", false) == true) {
                    val expiry = runCatching { Instant.parse(reply.optString("expiry")) }.getOrNull()
                    expiry?.takeIf { it.isAfter(Instant.now()) }?.let { purchase.purchaseToken to it }
                } else null
            }.maxByOrNull { it.second }
            handler.post {
                if (!alive() || attempt != generation) return@post
                val accepted = verified != null && session.acceptVerifiedPurchase(ticket, cfg.account, verified.first, verified.second)
                disconnect()
                if (accepted) report("Pro purchase verified. Access is checked securely for each investigation.")
                else {
                    // A temporary provider failure must not destroy an earlier candidate.
                    // Every paid server call revalidates it; restore can replace it.
                    report("Purchase verification is not complete. Restore purchases to try again; do not buy again.")
                }
            }
        }
    }

    private fun request(body: JSONObject): JSONObject? {
        var connection: HttpsURLConnection? = null
        return try {
            if (!session.isCurrent(ticket)) return null
            connection = endpoint.openConnection() as HttpsURLConnection
            connection.instanceFollowRedirects = false
            connection.requestMethod = "POST"
            connection.connectTimeout = 8000
            connection.readTimeout = 20000
            connection.doOutput = true
            connection.setRequestProperty("Authorization", "Bearer " + ticket.bearer)
            connection.setRequestProperty("Content-Type", "application/json")
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            if (connection.responseCode != 200) null
            else connection.inputStream.bufferedReader().use { reader ->
                val chars = CharArray(16384)
                var total = 0
                while (total < chars.size) {
                    val count = reader.read(chars, total, chars.size - total)
                    if (count < 0) break
                    total += count
                }
                if (total <= 0 || total == chars.size) null else JSONObject(String(chars, 0, total))
            }
        } catch (_: Exception) { null } finally { connection?.disconnect() }
    }

    private fun alive() = !closed && !activity.isFinishing && !activity.isDestroyed && session.isCurrent(ticket)
    private fun report(message: String) { if (alive()) onStatus(message) }
    private fun disconnect() {
        handler.removeCallbacks(timeout)
        attempt++
        verifying = false
        val old = client
        client = null
        config = null
        busy = false
        runCatching { old?.endConnection() }
    }
    fun close() { closed = true; disconnect(); worker.shutdownNow() }
}
