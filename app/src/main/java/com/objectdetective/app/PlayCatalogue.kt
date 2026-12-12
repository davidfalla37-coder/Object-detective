package com.objectdetective.app

import android.app.Activity
import android.app.AlertDialog
import android.os.Handler
import android.os.Looper
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.QueryProductDetailsParams

// Read-only staging integration. Payment launch is deliberately not exposed
// until the authenticated entitlement backend and Play Console are configured.
internal class PlayCatalogue(private val activity: Activity) {
    private val handler = Handler(Looper.getMainLooper())
    private var client: BillingClient? = null
    private val timeout = Runnable { finish("Google Play did not respond. Please try again.") }

    fun showPlans() {
        if (activity.isFinishing || activity.isDestroyed || client != null) return
        if (BuildConfig.PLAY_PRO_PRODUCT_ID.isBlank()) {
            show("Pro subscriptions are not configured yet. No payment has been taken.")
            return
        }
        try {
            val connection = BillingClient.newBuilder(activity)
                .setListener { _, _ -> /* This read-only screen never launches purchases. */ }
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build()
            client = connection
            handler.postDelayed(timeout, 15000)
            connection.startConnection(object : BillingClientStateListener {
                override fun onBillingSetupFinished(result: BillingResult) {
                    activity.runOnUiThread {
                        if (client !== connection) return@runOnUiThread
                        if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                            finish("Google Play subscriptions are unavailable on this device.")
                            return@runOnUiThread
                        }
                        val product = QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(BuildConfig.PLAY_PRO_PRODUCT_ID)
                            .setProductType(BillingClient.ProductType.SUBS).build()
                        val params = QueryProductDetailsParams.newBuilder().setProductList(listOf(product)).build()
                        connection.queryProductDetailsAsync(params) { response, details ->
                            activity.runOnUiThread {
                                if (client === connection) {
                                    val offers = if (response.responseCode == BillingClient.BillingResponseCode.OK)
                                        details.productDetailsList.flatMap { it.subscriptionOfferDetails.orEmpty() }
                                    else emptyList()
                                    val plans = offers.map { offer ->
                                        offer.pricingPhases.pricingPhaseList.joinToString(" then ") { phase ->
                                            val cycles = if (phase.billingCycleCount > 0) " × ${phase.billingCycleCount}" else ""
                                            "${phase.formattedPrice} / ${phase.billingPeriod}$cycles"
                                        }
                                    }.filter { it.isNotBlank() }.distinct()
                                    finish(if (plans.isEmpty()) "No eligible subscription plan was returned by Google Play." else
                                        plans.joinToString("\n\n") + "\n\nPrices supplied by Google Play. Purchases are not enabled in this staging build.")
                                }
                            }
                        }
                    }
                }
                override fun onBillingServiceDisconnected() {
                    activity.runOnUiThread { if (client === connection) finish("Google Play disconnected. Please try again.") }
                }
            })
        } catch (_: Exception) { finish("Unable to contact Google Play.") }
    }

    private fun show(message: String) {
        if (!activity.isFinishing && !activity.isDestroyed)
            AlertDialog.Builder(activity).setTitle("Object Detective Pro").setMessage(message)
                .setPositiveButton("OK", null).show()
    }

    private fun finish(message: String) { close(); show(message) }
    fun close() {
        handler.removeCallbacks(timeout)
        val connection = client
        client = null
        try { connection?.endConnection() } catch (_: Exception) {}
    }
}
